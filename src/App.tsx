import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { AlertTriangle, Radio } from 'lucide-react'
import { MicrophoneCapture } from './audio'
import { AutoAnswerGate } from './autoAnswer'
import { autoAnswerReadyStatus, autoAnswerStatusForDetection, type AutoAnswerUiStatus } from './autoAnswerStatus'
import { buildAnswerModels, modelsForMode } from './answerModels'
import { createDemoApi, demoSegments } from './demo'
import { AnswerWorkspace, type AnswerViewState, type AnswerViewStates } from './components/AnswerWorkspace'
import { DetectedQuestionPanel } from './components/DetectedQuestionPanel'
import { LastContext } from './components/LastContext'
import { QuestionBar } from './components/QuestionBar'
import { Toolbar } from './components/Toolbar'
import { SettingsView } from './components/SettingsView'
import { ResizableLiveWorkspace } from './components/ResizableLiveWorkspace'
import { CompactWorkspace } from './components/CompactWorkspace'
import { shouldHandleAnswerHotkey } from './hotkeys'
import { detectQuestion } from './questionDetector'
import { fullTranscript, promotePartial, rollingTranscript, upsertSegment } from './transcript'
import { buildVisualConfig } from './visualConfig'
import { buildTextContextConfig } from './textContextConfig'
import { beginVisualAnswerRequest, beginVisualFollowUpRequest, initialVisualAnswerState, reduceVisualAnswerEvent } from './visualState'
import { matchesVisualShortcut, subscribeToCompactModeShortcut, subscribeToVisualAskScreenShortcut, subscribeToVisualVoiceFollowUpShortcut } from './visualShortcut'
import { selectVoiceVisualFollowUp } from './voiceVisualFollowUp'
import { VISUAL_CAPTURE_RESPONSE_TIMEOUT_MESSAGE, VISUAL_CAPTURE_RESPONSE_TIMEOUT_MS, shouldShowVisualResponseTimeout } from './visualAskLifecycle'
import type { AnswerModel, AppStatus, AskRequest, AskSource, PartialTranscript, QuestionDetection, SafeConfig, SentContext, TextContextSnapshot, TranscriptSegment, VisualAskSource } from './types'

const defaultAnswerModels = buildAnswerModels({})
const emptyAnswer = (requestedAt?: number, source?: AskSource): AnswerViewState => ({ status: 'idle', text: '', requestedAt, source })
const emptyAnswers = (models: AnswerModel[], requestedAt?: number, source?: AskSource): AnswerViewStates =>
  Object.fromEntries(models.map((model) => [model.id, emptyAnswer(requestedAt, source)]))

const query = new URLSearchParams(window.location.search)
const isDemo = query.has('demo')
const isFreshDemo = isDemo && query.has('fresh')
const api = window.echodeck ?? (isDemo ? createDemoApi() : undefined)

export function App() {
  const [config, setConfig] = useState<SafeConfig>({
    answerHotkey: 'H',
    transcriptWindowSeconds: 15,
    sampleRate: 16000,
    language: 'auto',
    answerLanguageMode: 'auto',
    autoAnswer: true,
    autoAnswerOnPartial: true,
    autoAnswerDebounceMs: 400,
    autoAnswerContextSeconds: 8,
    autoAnswerMinChars: 20,
    autoAnswerCooldownMs: 6000,
    answerProviderFirstTokenTimeoutMs: 10000,
    answerModels: defaultAnswerModels,
    textContext: buildTextContextConfig({}),
    vision: buildVisualConfig({}),
    ui: {
      compactMode: true, compactModeEnabledDefault: false, compactWindowWidth: 1000, compactWindowHeight: 560,
      compactShowVisualThumbnail: true, compactFontSize: 14, showCompactButton: true, expandedVisualDefault: false, showTranscriptDefault: true,
      showBenchmarkButton: false, answerFontSize: 15, transcriptFontSize: 13, darkMode: true,
      transcriptDefaultExpanded: false, visualPreviewDefaultExpanded: false, showVisualDebugPanel: false, rememberLayout: true,
      questionCardDetailsDefault: false, showTextContextInline: false
    },
    compactShortcut: 'CommandOrControl+Shift+C',
    compactShortcutFallback: 'CommandOrControl+Option+C',
    compactShortcutDiagnostic: { configuredShortcut: 'CommandOrControl+Shift+C', registeredShortcut: '', fallbackUsed: false },
    stealthShortcut: 'CommandOrControl+Shift+D',
    missing: []
  })
  const [view, setView] = useState<'live' | 'settings'>('live')
  const [compactMode, setCompactMode] = useState(false)
  const [showContextDetails, setShowContextDetails] = useState(false)
  const [layoutResetNonce, setLayoutResetNonce] = useState(0)
  const [autoAnswerEnabled, setAutoAnswerEnabled] = useState(true)
  const [autoFeedback, setAutoFeedback] = useState<AutoAnswerUiStatus>(() => autoAnswerReadyStatus(false))
  const [benchmarkMode, setBenchmarkMode] = useState(false)
  const [status, setStatus] = useState<AppStatus>('idle')
  const [statusMessage, setStatusMessage] = useState('')
  const [segments, setSegments] = useState<TranscriptSegment[]>(isDemo && !isFreshDemo ? demoSegments : [])
  const [partial, setPartial] = useState<PartialTranscript | null>(isDemo && !isFreshDemo ? { timestamp: Date.now(), text: 'We are also considering a smaller closed beta for interview practice…' } : null)
  const [answers, setAnswers] = useState<AnswerViewStates>(() => emptyAnswers(modelsForMode(defaultAnswerModels, false)))
  const [lastContext, setLastContext] = useState<SentContext | null>(null)
  const [currentQuestion, setCurrentQuestion] = useState<QuestionDetection | null>(null)
  const [lastRequestStartedAt, setLastRequestStartedAt] = useState<number | undefined>()
  const [notice, setNotice] = useState('')
  const [manualQuestion, setManualQuestion] = useState('')
  const [visualAnswer, setVisualAnswer] = useState(initialVisualAnswerState)
  const [textContext, setTextContext] = useState<TextContextSnapshot>({ enabled: true, compactContext: '', turnCount: 0, charCount: 0 })
  const [stealthActive, setStealthActive] = useState(false)
  const microphone = useRef(new MicrophoneCapture())
  const segmentsRef = useRef(segments)
  const partialRef = useRef(partial)
  const answersRef = useRef(answers)
  const currentQuestionRef = useRef<QuestionDetection | null>(null)
  const visualAnswerRef = useRef(visualAnswer)
  const textContextRef = useRef(textContext)
  const compactModeRef = useRef(compactMode)
  const compactTogglePendingRef = useRef(false)
  const autoGateRef = useRef(new AutoAnswerGate({ cooldownMs: 6000 }))
  const autoDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const visualResponseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastFinalIdRef = useRef('')

  useEffect(() => { segmentsRef.current = segments }, [segments])
  useEffect(() => { partialRef.current = partial }, [partial])
  useEffect(() => { answersRef.current = answers }, [answers])
  useEffect(() => { currentQuestionRef.current = currentQuestion }, [currentQuestion])
  useEffect(() => { visualAnswerRef.current = visualAnswer }, [visualAnswer])
  useEffect(() => { textContextRef.current = textContext }, [textContext])
  useEffect(() => { compactModeRef.current = compactMode }, [compactMode])
  useEffect(() => { autoGateRef.current = new AutoAnswerGate({ cooldownMs: config.autoAnswerCooldownMs }) }, [config.autoAnswerCooldownMs])
  useEffect(() => {
    const values = Object.values(answers)
    if (values.some((answer) => answer.status === 'streaming')) {
      setAutoFeedback({ phase: 'streaming', message: 'Streaming answers…' })
    } else if (values.some((answer) => answer.status === 'loading')) {
      setAutoFeedback({ phase: 'sending', message: 'Sending question to models…' })
    } else if (values.some((answer) => answer.status === 'done' || answer.status === 'error') && values.every((answer) => answer.status === 'done' || answer.status === 'error')) {
      setAutoFeedback({ phase: 'complete', message: autoAnswerEnabled ? 'Answers complete. Listening for the next question…' : 'Answers complete. Auto Answer is OFF.' })
    }
  }, [answers, autoAnswerEnabled])

  const answersBusy = useCallback(() => Object.values(answersRef.current).some((answer) => answer.status === 'loading' || answer.status === 'streaming'), [])

  const startAnswerRequest = useCallback(async (request: AskRequest) => {
    if (!api) return
    setNotice('')
    const questionText = (request.questionText || request.text).trim()
    if (!questionText) {
      setNotice(request.source === 'manual' ? 'Type a question first.' : 'The recent transcript buffer is empty.')
      return
    }
    const sentAt = Date.now()
    const payload: AskRequest = {
      ...request,
      text: questionText,
      questionText,
      recentContext: request.recentContext ?? '',
      rawSttSnippet: request.rawSttSnippet,
      benchmarkMode
    }
    setLastRequestStartedAt(sentAt)
    setAutoFeedback({ phase: 'sending', message: 'Sending question to models…' })
    setLastContext({ ...payload, sentAt, requestStartedAt: sentAt })
    setAnswers(emptyAnswers(modelsForMode(config.answerModels, benchmarkMode), sentAt, request.source))
    const result = await api.ask(payload)
    if (!result.ok) setNotice(result.error ?? 'Could not start answer requests')
  }, [benchmarkMode, config.answerModels])

  const sendDetectedQuestion = useCallback((detection: QuestionDetection, source: AskSource) => {
    const displayedDetection: QuestionDetection = source === 'manual'
      ? { ...detection, source: 'manual', detectedAt: Date.now() }
      : detection
    setCurrentQuestion(displayedDetection)
    setAutoFeedback({ phase: 'detected', message: 'Question detected, preparing answer…' })
    currentQuestionRef.current = displayedDetection
    void startAnswerRequest({
      source,
      text: detection.questionText,
      questionText: detection.questionText,
      recentContext: detection.recentContext,
      rawSttSnippet: detection.rawSttSnippet,
      language: detection.language,
      confidence: detection.confidence
    })
  }, [startAnswerRequest])

  const sendAutoDetection = useCallback((detection: QuestionDetection) => {
    const now = Date.now()
    const decision = autoGateRef.current.plan(detection, now, answersBusy())
    if (decision.action === 'ignore') return
    autoGateRef.current.markSent(detection, now)
    sendDetectedQuestion(detection, decision.detection.source === 'partial' ? 'auto-partial' : 'auto-final')
  }, [answersBusy, sendDetectedQuestion])

  useEffect(() => {
    if (!api) {
      setNotice('Electron bridge unavailable. Run this app with npm run dev.')
      return
    }
    void Promise.all([api.getConfig(), api.getTextContext()]).then(async ([nextConfig, nextTextContext]) => {
      setConfig(nextConfig)
      setTextContext(nextTextContext)
      setAutoAnswerEnabled(nextConfig.autoAnswer)
      setAutoFeedback(nextConfig.autoAnswer ? autoAnswerReadyStatus(false) : { phase: 'off', message: 'Auto Answer is OFF. Use Ask now to send recent speech manually.' })
      setAnswers(emptyAnswers(modelsForMode(nextConfig.answerModels, false)))
      if (nextConfig.ui.compactModeEnabledDefault) {
        const result = await api.setCompactMode(true)
        if (result.ok) {
          compactModeRef.current = true
          setCompactMode(true)
        }
        else setNotice(result.error ?? 'Could not enter Compact Mode.')
      }
    })
    const offStt = api.onSttEvent((event) => {
      if (event.type === 'status') {
        setStatus(event.status)
        setStatusMessage(event.message ?? '')
      } else if (event.type === 'partial') {
        partialRef.current = event.partial
        setPartial(event.partial)
      } else if (event.type === 'final') {
        setSegments((current) => {
          const next = upsertSegment(current, event.segment)
          segmentsRef.current = next
          return next
        })
      } else {
        setStatus('error')
        setStatusMessage(event.message)
        setNotice(event.message)
      }
    })
    const offAnswers = api.onAnswerEvent((event) => {
      setAnswers((current) => {
        const answer = current[event.provider] ?? emptyAnswer()
        const now = Date.now()
        if (event.type === 'status') {
          return {
            ...current,
            [event.provider]: {
              ...answer,
              status: event.status,
              ...(event.status === 'loading' ? { text: '', error: undefined } : {}),
              ...(event.status === 'done' && answer.requestedAt ? { completeMs: now - answer.requestedAt } : {})
            }
          }
        }
        if (event.type === 'chunk') {
          return {
            ...current,
            [event.provider]: {
              ...answer,
              text: answer.text + event.text,
              error: undefined,
              firstTokenMs: answer.firstTokenMs ?? (answer.requestedAt ? now - answer.requestedAt : undefined)
            }
          }
        }
        return {
          ...current,
          [event.provider]: {
            ...answer,
            status: 'error',
            error: event.message,
            failureKind: event.kind,
            completeMs: answer.requestedAt ? now - answer.requestedAt : undefined
          }
        }
      })
    })
    const offVisualAnswer = api.onVisualAnswerEvent((event) => {
      console.info('[EchoDeck][Visual] renderer event received', event.type === 'status' ? event.status : event.type)
      if (visualResponseTimerRef.current) {
        clearTimeout(visualResponseTimerRef.current)
        visualResponseTimerRef.current = null
      }
      setVisualAnswer((current) => reduceVisualAnswerEvent(current, event))
    })
    const offTextContext = api.onTextContextEvent((event) => {
      setTextContext(event.snapshot)
      if (event.cleared) setNotice('Text context cleared. Transcript and Visual session were kept.')
    })
    void api.getStealth().then(setStealthActive)
    const offStealth = api.onStealthToggle((active) => setStealthActive(active))
    return () => {
      offStt(); offAnswers(); offVisualAnswer(); offTextContext(); offStealth()
      if (visualResponseTimerRef.current) clearTimeout(visualResponseTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!autoAnswerEnabled || !config.autoAnswerOnPartial || !partial?.text.trim()) return
    const detection = detectQuestion({
      source: 'partial',
      text: partial.text,
      segments: segmentsRef.current,
      partial,
      contextSeconds: config.autoAnswerContextSeconds,
      minChars: config.autoAnswerMinChars,
      hasTextContext: textContextRef.current.turnCount > 0,
      hasVisualContext: visualAnswerRef.current.hasScreenshot || visualAnswerRef.current.turns.length > 0
    })
    setAutoFeedback(autoAnswerStatusForDetection({
      autoEnabled: autoAnswerEnabled,
      detected: detection.detected,
      source: 'partial',
      text: partial.text,
      minChars: config.autoAnswerMinChars,
      reason: detection.reason
    }))
    if (!detection.detected) return
    setCurrentQuestion(detection)

    if (autoDebounceTimerRef.current) clearTimeout(autoDebounceTimerRef.current)
    autoDebounceTimerRef.current = setTimeout(() => {
      const latestPartial = partialRef.current
      if (!latestPartial?.text.trim()) return
      const latestDetection = detectQuestion({
        source: 'partial',
        text: latestPartial.text,
        segments: segmentsRef.current,
        partial: latestPartial,
        contextSeconds: config.autoAnswerContextSeconds,
        minChars: config.autoAnswerMinChars,
        hasTextContext: textContextRef.current.turnCount > 0,
        hasVisualContext: visualAnswerRef.current.hasScreenshot || visualAnswerRef.current.turns.length > 0
      })
      if (latestDetection.detected) {
        setCurrentQuestion(latestDetection)
        sendAutoDetection(latestDetection)
      }
    }, config.autoAnswerDebounceMs)

    return () => {
      if (autoDebounceTimerRef.current) clearTimeout(autoDebounceTimerRef.current)
    }
  }, [autoAnswerEnabled, config.autoAnswerContextSeconds, config.autoAnswerDebounceMs, config.autoAnswerMinChars, config.autoAnswerOnPartial, partial, sendAutoDetection])

  useEffect(() => {
    if (!autoAnswerEnabled || segments.length === 0) return
    const latest = segments.at(-1)
    if (!latest || latest.id === lastFinalIdRef.current) return
    lastFinalIdRef.current = latest.id
    if (autoDebounceTimerRef.current) clearTimeout(autoDebounceTimerRef.current)
    const detection = detectQuestion({
      source: 'final',
      text: latest.text,
      segments,
      partial: partialRef.current,
      contextSeconds: config.autoAnswerContextSeconds,
      minChars: config.autoAnswerMinChars,
      hasTextContext: textContextRef.current.turnCount > 0,
      hasVisualContext: visualAnswerRef.current.hasScreenshot || visualAnswerRef.current.turns.length > 0
    })
    setAutoFeedback(autoAnswerStatusForDetection({
      autoEnabled: autoAnswerEnabled,
      detected: detection.detected,
      source: 'final',
      text: latest.text,
      minChars: config.autoAnswerMinChars,
      reason: detection.reason
    }))
    if (!detection.detected) {
      setCurrentQuestion(null)
      currentQuestionRef.current = null
      return
    }
    setCurrentQuestion(detection)
    sendAutoDetection(detection)
  }, [autoAnswerEnabled, config.autoAnswerContextSeconds, config.autoAnswerMinChars, segments, sendAutoDetection])

  const start = useCallback(async () => {
    if (!api) return
    setNotice('')
    const allowed = await api.requestMicrophone()
    if (!allowed) {
      setStatus('error')
      setNotice('Microphone permission was denied. Enable EchoDeck in System Settings → Privacy & Security → Microphone.')
      return
    }
    const result = await api.startTranscription()
    if (!result.ok) {
      setNotice(result.error ?? 'Could not start transcription')
      return
    }
    try {
      if (!isDemo) await microphone.current.start(config.sampleRate, api.sendAudio)
      setStatus('listening')
      setAutoFeedback(autoAnswerEnabled
        ? { phase: 'listening', message: 'Listening for interviewer question…' }
        : { phase: 'off', message: 'Auto Answer is OFF. Use Ask now to send recent speech manually.' })
    } catch (error) {
      await api.stopTranscription()
      setStatus('error')
      setNotice(error instanceof Error ? error.message : String(error))
    }
  }, [autoAnswerEnabled, config.sampleRate])

  const stop = useCallback(async () => {
    const activePartial = partialRef.current
    if (activePartial?.text.trim()) {
      setSegments((current) => {
        const next = promotePartial(current, activePartial)
        segmentsRef.current = next
        return next
      })
      partialRef.current = null
      setPartial(null)
    }
    await microphone.current.stop()
    await api?.stopTranscription()
    setStatus('idle')
    setAutoFeedback(autoAnswerEnabled ? autoAnswerReadyStatus(false) : { phase: 'off', message: 'Auto Answer is OFF. Use Ask now to send recent speech manually.' })
  }, [autoAnswerEnabled])

  useEffect(() => () => { void microphone.current.stop(); void api?.stopTranscription() }, [])

  const askRecent = useCallback(() => {
    const latestQuestion = currentQuestionRef.current
    if (latestQuestion?.detected) {
      sendDetectedQuestion(latestQuestion, 'manual')
      return
    }
    const text = rollingTranscript(segmentsRef.current, partialRef.current, config.autoAnswerContextSeconds || config.transcriptWindowSeconds)
    void startAnswerRequest({ source: 'manual', text, questionText: text, recentContext: text })
  }, [config.autoAnswerContextSeconds, config.transcriptWindowSeconds, sendDetectedQuestion, startAnswerRequest])

  const askScreen = useCallback(async (source: VisualAskSource) => {
    console.info('[EchoDeck][Visual] askScreen invoked', { source })
    if (!api) {
      setVisualAnswer((current) => reduceVisualAnswerEvent(current, { type: 'error', kind: 'capture', message: 'Visual Answer bridge is unavailable.' }))
      return
    }
    if (['capturing', 'sending', 'streaming'].includes(visualAnswerRef.current.status)) return
    const latestQuestion = currentQuestionRef.current
    const detectedQuestion = latestQuestion?.detected ? latestQuestion.questionText : ''
    const recentContext = latestQuestion?.recentContext
      || rollingTranscript(segmentsRef.current, partialRef.current, Math.min(15, Math.max(10, config.transcriptWindowSeconds)))
    const requestedAt = Date.now()
    setVisualAnswer(beginVisualAnswerRequest(requestedAt))
    if (visualResponseTimerRef.current) clearTimeout(visualResponseTimerRef.current)
    visualResponseTimerRef.current = setTimeout(() => {
      visualResponseTimerRef.current = null
      setVisualAnswer((current) => shouldShowVisualResponseTimeout(current, requestedAt)
        ? reduceVisualAnswerEvent(current, { type: 'error', kind: 'capture', message: VISUAL_CAPTURE_RESPONSE_TIMEOUT_MESSAGE })
        : current)
    }, VISUAL_CAPTURE_RESPONSE_TIMEOUT_MS)
    try {
      const result = await api.askScreen({
        source,
        detectedQuestion,
        recentContext,
        manualQuestion: manualQuestion.trim()
      })
      if (!result.ok) {
        if (visualResponseTimerRef.current) clearTimeout(visualResponseTimerRef.current)
        visualResponseTimerRef.current = null
        setVisualAnswer((current) => reduceVisualAnswerEvent(current, {
          type: 'error', kind: 'capture', message: result.error ?? 'Could not start Visual Answer'
        }))
      }
    } catch (error) {
      if (visualResponseTimerRef.current) clearTimeout(visualResponseTimerRef.current)
      visualResponseTimerRef.current = null
      const message = error instanceof Error ? error.message : String(error)
      setVisualAnswer((current) => reduceVisualAnswerEvent(current, {
        type: 'error', kind: 'capture', message: `Ask Screen IPC failed: ${message}`
      }))
    }
  }, [config.transcriptWindowSeconds, manualQuestion])

  const askScreenFromButton = useCallback(() => {
    console.info('[EchoDeck][Visual] Ask Screen button clicked')
    void askScreen('button')
  }, [askScreen])

  const askVisualFollowUp = useCallback(async (question: string) => {
    if (!api) return false
    setVisualAnswer((current) => beginVisualFollowUpRequest(current))
    const result = await api.followUpVisual({ question, source: 'typed' })
    if (!result.ok) {
      setVisualAnswer((current) => reduceVisualAnswerEvent(current, {
        type: 'error', kind: 'provider', message: result.error ?? 'Could not start visual follow-up'
      }))
      return false
    }
    return true
  }, [])

  const askVisualVoiceFollowUp = useCallback(async () => {
    if (!api) return
    if (!config.vision.voiceFollowUpEnabled) {
      setNotice('Voice visual follow-up is disabled.')
      return
    }
    const currentVisual = visualAnswerRef.current
    if (!currentVisual.hasScreenshot) {
      setNotice('Capture a screen first.')
      return
    }
    if (currentVisual.status === 'capturing' || currentVisual.status === 'sending' || currentVisual.status === 'streaming') {
      setNotice('Visual request already running.')
      return
    }
    const selection = selectVoiceVisualFollowUp({
      currentQuestion: currentQuestionRef.current,
      segments: segmentsRef.current,
      partial: partialRef.current,
      windowSeconds: config.vision.voiceFollowUpWindowSeconds
    })
    if (!selection) {
      setNotice('No recent speech question detected.')
      return
    }
    setNotice('')
    setVisualAnswer((current) => beginVisualFollowUpRequest(current))
    const result = await api.followUpVisual({ question: selection.question, source: 'voice' })
    if (!result.ok) {
      setVisualAnswer((current) => reduceVisualAnswerEvent(current, {
        type: 'error', kind: 'provider', message: result.error ?? 'Could not start voice visual follow-up'
      }))
      setNotice(result.error ?? 'Could not start voice visual follow-up')
    }
  }, [config.vision.voiceFollowUpEnabled, config.vision.voiceFollowUpWindowSeconds])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!shouldHandleAnswerHotkey(event, config.answerHotkey)) return
      event.preventDefault()
      askRecent()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [askRecent, config.answerHotkey])

  useEffect(() => {
    if (!api) return
    return subscribeToVisualAskScreenShortcut(api, () => {
      console.info('[EchoDeck][Visual] global Ask Screen shortcut received')
      void askScreen('global-shortcut')
    })
  }, [askScreen])

  useEffect(() => {
    if (!api || !config.vision.voiceFollowUpEnabled) return
    return subscribeToVisualVoiceFollowUpShortcut(api, () => { void askVisualVoiceFollowUp() })
  }, [askVisualVoiceFollowUp, config.vision.voiceFollowUpEnabled])

  useEffect(() => {
    if (config.vision.shortcutDiagnostic?.registeredShortcut) return
    const onVisualHotkey = (event: KeyboardEvent) => {
      if (!matchesVisualShortcut(event, config.vision.shortcut)) return
      event.preventDefault()
      void askScreen('global-shortcut')
    }
    window.addEventListener('keydown', onVisualHotkey)
    return () => window.removeEventListener('keydown', onVisualHotkey)
  }, [askScreen, config.vision.shortcut, config.vision.shortcutDiagnostic?.registeredShortcut])

  const transcript = useMemo(() => fullTranscript(segments, partial), [segments, partial])
  const voiceVisualFollowUpAvailable = useMemo(() => Boolean(selectVoiceVisualFollowUp({
    currentQuestion,
    segments,
    partial,
    windowSeconds: config.vision.voiceFollowUpWindowSeconds
  })), [config.vision.voiceFollowUpWindowSeconds, currentQuestion, partial, segments])
  const copy = async (text: string, label: string) => {
    if (!text) { setNotice(`Nothing to copy from ${label}.`); return }
    try {
      if (api) await api.copyText(text)
      else await navigator.clipboard.writeText(text)
      setNotice(`${label} copied.`)
    } catch (error) {
      setNotice(`Could not copy ${label}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  const newTopic = useCallback(async () => {
    if (!api) return
    const result = await api.newTextTopic()
    if (!result.ok) setNotice(result.error ?? 'Could not clear text context.')
  }, [])

  const toggleStealth = useCallback(() => {
    if (!api) return
    void api.toggleStealth().then(setStealthActive)
  }, [])

  const toggleCompactMode = useCallback(async () => {
    if (compactTogglePendingRef.current) return
    compactTogglePendingRef.current = true
    const next = !compactModeRef.current
    try {
      if (api) {
        const result = await api.setCompactMode(next)
        if (!result.ok) {
          setNotice(result.error ?? `Could not ${next ? 'enter' : 'exit'} Compact Mode.`)
          return
        }
      }
      compactModeRef.current = next
      setCompactMode(next)
    } finally {
      compactTogglePendingRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!api) return
    return subscribeToCompactModeShortcut(api, () => { void toggleCompactMode() })
  }, [toggleCompactMode])

  useEffect(() => {
    if (config.compactShortcutDiagnostic?.registeredShortcut) return
    const onCompactShortcut = (event: KeyboardEvent) => {
      if (!matchesVisualShortcut(event, config.compactShortcut)) return
      event.preventDefault()
      void toggleCompactMode()
    }
    window.addEventListener('keydown', onCompactShortcut)
    return () => window.removeEventListener('keydown', onCompactShortcut)
  }, [config.compactShortcut, config.compactShortcutDiagnostic?.registeredShortcut, toggleCompactMode])

  const busy = Object.values(answers).some((answer) => answer.status === 'loading' || answer.status === 'streaming')
  const visualBusy = visualAnswer.status === 'capturing' || visualAnswer.status === 'sending' || visualAnswer.status === 'streaming'
  const hasTranscript = segments.length > 0 || Boolean(partial?.text.trim())

  if (compactMode) return <div className={config.ui.darkMode ? '' : 'light-mode'}><CompactWorkspace
    models={config.answerModels}
    answers={answers}
    visualConfig={config.vision}
    visualState={visualAnswer}
    appStatus={status}
    fontSize={config.ui.compactFontSize}
    showVisualThumbnail={config.ui.compactShowVisualThumbnail}
    shortcut={config.compactShortcutDiagnostic?.registeredShortcut || config.compactShortcut}
    onExit={() => void toggleCompactMode()}
    onStart={() => void start()}
    onStop={() => void stop()}
    onNewTopic={() => void newTopic()}
    onAskScreen={askScreenFromButton}
    onVoiceVisualFollowUp={() => void askVisualVoiceFollowUp()}
    onCopy={(text, label) => void copy(text, label)}
  /></div>

  if (view === 'settings') return <div className={config.ui.darkMode ? '' : 'light-mode'}><SettingsView api={api} onClose={() => setView('live')} /></div>

  return (
    <main
      className={`app-shell${config.ui.compactMode ? ' compact-mode' : ''}${config.ui.darkMode ? '' : ' light-mode'}`}
      style={{ '--answer-font-size': `${config.ui.answerFontSize}px`, '--transcript-font-size': `${config.ui.transcriptFontSize}px` } as CSSProperties}
    >
      <div className="title-region" aria-hidden="true"><Radio size={14} /> EchoDeck <span>/ live answer workspace</span></div>
      <Toolbar
        status={status}
        statusMessage={statusMessage}
        onStart={() => void start()}
        onStop={() => void stop()}
        onCopy={() => void copy(transcript, 'Transcript')}
        onClear={() => {
          segmentsRef.current = []
          partialRef.current = null
          setSegments([])
          setPartial(null)
          setCurrentQuestion(null)
          currentQuestionRef.current = null
          setAutoFeedback(autoAnswerEnabled ? autoAnswerReadyStatus(status === 'listening') : { phase: 'off', message: 'Auto Answer is OFF. Use Ask now to send recent speech manually.' })
          setNotice('Transcript cleared.')
        }}
        onNewTopic={() => void newTopic()}
        onAskRecent={askRecent}
        onAskScreen={askScreenFromButton}
        askScreenDisabled={visualBusy}
        autoAnswerEnabled={autoAnswerEnabled}
        onToggleAutoAnswer={() => setAutoAnswerEnabled((enabled) => {
          const next = !enabled
          setAutoFeedback(next ? autoAnswerReadyStatus(status === 'listening') : { phase: 'off', message: 'Auto Answer is OFF. Use Ask now to send recent speech manually.' })
          return next
        })}
        benchmarkMode={benchmarkMode}
        benchmarkDisabled={busy}
        onToggleBenchmark={() => {
          setBenchmarkMode((enabled) => {
            const next = !enabled
            setAnswers(emptyAnswers(modelsForMode(config.answerModels, next)))
            setNotice(next ? 'Benchmark mode: all configured model slots will run.' : 'Normal mode: enabled model slots only.')
            return next
          })
        }}
        windowSeconds={config.transcriptWindowSeconds}
        hotkey={config.answerHotkey}
        visualShortcut={config.vision}
        textContext={config.textContext}
        onOpenSettings={() => setView('settings')}
        onVoiceVisualFollowUp={() => void askVisualVoiceFollowUp()}
        voiceVisualFollowUpAvailable={config.vision.voiceFollowUpEnabled}
        voiceVisualFollowUpDisabled={!visualAnswer.hasScreenshot || visualAnswer.status === 'capturing' || visualAnswer.status === 'sending' || visualAnswer.status === 'streaming'}
        showBenchmarkButton={config.ui.showBenchmarkButton}
        onToggleContextDetails={() => setShowContextDetails((visible) => !visible)}
        onResetLayout={() => { setLayoutResetNonce((value) => value + 1); setNotice('Live workspace layout reset.') }}
        stealthActive={stealthActive}
        onToggleStealth={toggleStealth}
        stealthShortcut={config.stealthShortcut}
        onToggleCompact={() => void toggleCompactMode()}
        compactActive={compactMode}
        compactShortcut={config.compactShortcut}
        compactShortcutDiagnostic={config.compactShortcutDiagnostic}
        showCompactButton={config.ui.showCompactButton}
      />

      <div className="status-stack">
        {config.missing.length ? (
          <div className="setup-banner"><AlertTriangle size={15} /> Setup required: {config.missing.join(', ')}. Add them to <code>.env</code>.</div>
        ) : null}
        {notice ? <div className="notice" role="status">{notice}<button onClick={() => setNotice('')}>Dismiss</button></div> : null}
        <DetectedQuestionPanel detection={currentQuestion} autoAnswerEnabled={autoAnswerEnabled} requestStartedAt={lastRequestStartedAt} autoStatus={autoFeedback} canAskNow={hasTranscript} onAskNow={askRecent} textContextConfig={config.textContext} textContext={textContext} detailsDefault={config.ui.questionCardDetailsDefault} showTextContextInline={config.ui.showTextContextInline} showContextDebug={showContextDetails} />
        {showContextDetails ? <LastContext context={lastContext} /> : null}
      </div>

      {benchmarkMode ? <div className="workspace transcript-hidden"><AnswerWorkspace models={config.answerModels} answers={answers} benchmarkMode onCopy={(text, label) => void copy(text, label)} /></div> : <ResizableLiveWorkspace
        models={config.answerModels} answers={answers} segments={segments} partial={partial}
        visualConfig={config.vision} visualState={visualAnswer}
        listening={status === 'listening'}
        transcriptDefaultExpanded={config.ui.transcriptDefaultExpanded}
        previewDefaultExpanded={config.ui.visualPreviewDefaultExpanded}
        showVisualDebug={config.vision.debugEnabled && config.ui.showVisualDebugPanel}
        rememberLayout={config.ui.rememberLayout} resetNonce={layoutResetNonce}
        onCopyAnswer={(text, label) => void copy(text, label)} onAskScreen={askScreenFromButton}
        onCopyVisual={(text) => void copy(text, 'Visual answer')} onCancelVisual={() => void api?.cancelVisualAnswer()}
        onVisualFollowUp={askVisualFollowUp} onVoiceVisualFollowUp={() => void askVisualVoiceFollowUp()}
      />}
      <QuestionBar
        value={manualQuestion}
        onChange={setManualQuestion}
        onAsk={(question) => void startAnswerRequest({ source: 'manual', text: question, questionText: question, recentContext: '' })}
        disabled={busy}
      />
    </main>
  )
}
