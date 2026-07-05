import type { AnswerEvent, EchoDeckApi, SafeConfig, SttEvent, TextContextEvent, TextContextSnapshot, TextSessionView, TranscriptSegment, VisualAnswerEvent, VisualSessionView } from './types'
import { buildAnswerModels, modelsForMode } from './answerModels'
import { buildVisualConfig } from './visualConfig'
import { buildTextContextConfig } from './textContextConfig'
import { buildUiPreferences } from './uiPreferences'

const now = Date.now()
export const demoSegments: TranscriptSegment[] = [
  ['Good morning everyone, thanks for joining.', 45],
  ['Today we’ll review Q2 results and the roadmap.', 39],
  ['Revenue grew 18 percent year over year, driven by enterprise adoption.', 32],
  ['Churn improved to 2.1 percent, down from 3.4.', 25],
  ['We launched Slack and Microsoft Teams integrations this quarter.', 18],
  ['Looking ahead, our focus is reliability, international expansion, and AI features.', 11],
  ['What AI features are coming next, and when should we expect a beta?', 5]
].map(([text, seconds], index) => ({
  id: `demo-${index}`,
  text: String(text),
  timestampStart: now - Number(seconds) * 1000
}))

const demoAnswers = {
  'yandex-pro': 'The beta is planned for the next product cycle. It will focus on faster summaries and multilingual transcript tools, with timing confirmed after reliability testing.',
  'polza-qwen3-max': 'The upcoming beta focuses on multilingual transcripts and faster summaries after the reliability milestone.',
  'yandex-lite': 'The next AI features are faster summaries and multilingual transcripts. A beta is expected after the current reliability work is complete.',
  'polza-gpt54-mini': 'The team is preparing summary and multilingual transcript features. The beta date is not final yet, but it should follow the reliability milestone.',
  'polza-gpt4o-mini': 'A smaller beta should follow reliability testing, covering summaries and multilingual transcript tools.',
  'polza-step-37-flash': 'The beta will cover summary and multilingual features once the current reliability work is complete.'
}

export function createDemoApi(): EchoDeckApi {
  const sttListeners = new Set<(event: SttEvent) => void>()
  const answerListeners = new Set<(event: AnswerEvent) => void>()
  const visualListeners = new Set<(event: VisualAnswerEvent) => void>()
  const textContextListeners = new Set<(event: TextContextEvent) => void>()
  const visualNoResponse = new URLSearchParams(window.location.search).has('visualNoResponse')
  const demoVisualConfig = buildVisualConfig({
    VISUAL_DEBUG: new URLSearchParams(window.location.search).has('visualDebug') ? 'true' : 'false'
  })
  let visualSession: VisualSessionView | undefined
  let turnSequence = 0
  let textTurnSequence = 0
  let textSession: TextSessionView | undefined
  const longAnswers = new URLSearchParams(window.location.search).has('longAnswers')
  const turnId = () => `demo-visual-turn-${++turnSequence}`
  const sessionView = () => visualSession ? { ...visualSession, turns: visualSession.turns.map((turn) => ({ ...turn })) } : undefined
  const textContextConfig = buildTextContextConfig({})
  const textSnapshot = (): TextContextSnapshot => {
    if (!textSession) return { enabled: true, compactContext: '', turnCount: 0, charCount: 0 }
    const turns = textSession.turns.slice(-textContextConfig.maxTurns)
    const compactContext = [`Topic: ${textSession.topicTitle || 'Current topic'}`, ...turns.map((turn) => `${turn.role === 'user' ? 'User' : `Assistant${turn.modelLabel ? ` (${turn.modelLabel})` : ''}`}: ${turn.text}`)].join('\n\n').slice(0, textContextConfig.maxChars)
    return { enabled: true, session: { ...textSession, turns: textSession.turns.map((turn) => ({ ...turn })) }, compactContext, turnCount: turns.length, charCount: compactContext.length }
  }
  const emitTextContext = (cleared = false) => {
    const event = { snapshot: textSnapshot(), ...(cleared ? { cleared: true } : {}) }
    textContextListeners.forEach((listener) => listener(event))
  }
  const config: SafeConfig = {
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
    answerModels: buildAnswerModels({}),
    textContext: textContextConfig,
    vision: demoVisualConfig,
    ui: buildUiPreferences({}),
    compactShortcut: 'CommandOrControl+Shift+C',
    compactShortcutFallback: 'CommandOrControl+Option+C',
    compactShortcutDiagnostic: { configuredShortcut: 'CommandOrControl+Shift+C', registeredShortcut: '', fallbackUsed: false },
    stealthShortcut: 'CommandOrControl+Shift+D',
    missing: []
  }

  return {
    getConfig: async () => config,
    getSettings: async () => ({ target: '.env', groups: [] }),
    saveSettings: async () => ({ ok: true, restartRequired: true }),
    revealSettingSecret: async () => ({ ok: true, value: '' }),
    copySettingSecret: async () => ({ ok: true }),
    requestMicrophone: async () => true,
    startTranscription: async () => {
      sttListeners.forEach((listener) => listener({ type: 'status', status: 'listening' }))
      return { ok: true }
    },
    stopTranscription: async () => {
      sttListeners.forEach((listener) => listener({ type: 'status', status: 'idle' }))
    },
    sendAudio: () => undefined,
    copyText: async (text) => navigator.clipboard.writeText(text),
    setCompactMode: async () => ({ ok: true }),
    onCompactModeShortcut: () => () => undefined,
    ask: async (request) => {
      const question = (request.questionText || request.text).trim()
      const timestamp = new Date().toISOString()
      if (!textSession) textSession = { id: `demo-text-${Date.now()}`, createdAt: timestamp, updatedAt: timestamp, topicTitle: question.slice(0, 80), turns: [] }
      const lastUser = [...textSession.turns].reverse().find((turn) => turn.role === 'user')
      if (lastUser?.text.toLowerCase().trim() !== question.toLowerCase()) {
        textSession.turns.push({ id: `demo-text-turn-${++textTurnSequence}`, role: 'user', text: question, timestamp })
        textSession.updatedAt = timestamp
        emitTextContext()
      }
      for (const model of modelsForMode(config.answerModels, request.benchmarkMode === true)) {
        const id = model.id as keyof typeof demoAnswers
        const baseText = demoAnswers[id] ?? `Demo answer from ${model.label}.`
        const text = longAnswers ? Array.from({ length: 10 }, (_, index) => `${index + 1}. ${baseText}`).join('\n\n') : baseText
        answerListeners.forEach((listener) => listener({ provider: id, type: 'status', status: 'streaming' }))
        answerListeners.forEach((listener) => listener({ provider: id, type: 'chunk', text }))
        answerListeners.forEach((listener) => listener({ provider: id, type: 'status', status: 'done' }))
      }
      const preferred = demoAnswers['yandex-pro']
      textSession.turns.push({ id: `demo-text-turn-${++textTurnSequence}`, role: 'assistant', text: preferred, modelLabel: 'YandexGPT 5.1 Pro', timestamp: new Date().toISOString() })
      textSession.updatedAt = new Date().toISOString()
      emitTextContext()
      return { ok: true }
    },
    getTextContext: async () => textSnapshot(),
    newTextTopic: async () => {
      textSession = undefined
      emitTextContext(true)
      return { ok: true }
    },
    askScreen: async (request) => {
      if (visualNoResponse) return { ok: true }
      const capturedAt = Date.now()
      const preview = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+X8X7WQAAAABJRU5ErkJggg=='
      const initialUserTurn = { id: turnId(), role: 'user' as const, text: request.manualQuestion || request.detectedQuestion || 'Analyze the screenshot.', timestamp: new Date(capturedAt).toISOString(), source: 'initial' as const }
      const assistantTurn = { id: turnId(), role: 'assistant' as const, text: '', timestamp: new Date(capturedAt).toISOString() }
      const createdSession = { id: `demo-session-${capturedAt}`, createdAt: new Date(capturedAt).toISOString(), hasScreenshot: true, turns: [initialUserTurn, assistantTurn] }
      visualSession = createdSession
      visualListeners.forEach((listener) => listener({ type: 'status', status: 'capturing', operation: 'initial' }))
      visualListeners.forEach((listener) => listener({
        type: 'status',
        status: 'sending',
        operation: 'initial',
        screenshotPreview: preview,
        context: {
          detectedQuestion: request.detectedQuestion ?? '',
          recentContext: request.recentContext ?? '',
          manualQuestion: request.manualQuestion ?? '',
          capturedAt
        },
        requestDebug: {
          model: demoVisualConfig.model,
          modelLabel: demoVisualConfig.modelLabel,
          timestamp: new Date(capturedAt).toISOString(),
          source: request.source,
          imageAttached: true,
          imageMime: 'image/png',
          imageDataUrlPrefix: 'data:image/png;base64',
          imageDataUrlLength: preview.length,
          previewPresent: true,
          detectedQuestion: request.detectedQuestion ?? '',
          recentContext: request.recentContext ?? '',
          manualQuestion: request.manualQuestion ?? '',
          textPromptChars: (request.detectedQuestion?.length ?? 0) + (request.recentContext?.length ?? 0) + (request.manualQuestion?.length ?? 0) + 200,
          maxTokens: demoVisualConfig.maxTokens,
          temperature: demoVisualConfig.temperature,
          visualSessionId: createdSession.id,
          followUpEnabled: demoVisualConfig.followUpEnabled,
          turnCount: createdSession.turns.length,
          usingPreviousScreenshot: false,
          historyTurnsSent: 0,
          latestFollowUpQuestion: ''
        },
        session: sessionView()
      }))
      const answer = 'The slide shows a product roadmap with reliability first, followed by multilingual summaries. Emphasize that the beta starts after the reliability milestone.'
      visualListeners.forEach((listener) => listener({ type: 'status', status: 'streaming', session: sessionView() }))
      assistantTurn.text = answer
      visualListeners.forEach((listener) => listener({ type: 'chunk', text: answer, turnId: assistantTurn.id }))
      visualListeners.forEach((listener) => listener({ type: 'status', status: 'complete', session: sessionView() }))
      return { ok: true }
    },
    followUpVisual: async ({ question, source = 'typed' }) => {
      if (!visualSession) return { ok: false, error: 'Capture a screen first.' }
      const session = visualSession
      const timestamp = new Date().toISOString()
      const userTurn = { id: turnId(), role: 'user' as const, text: question, timestamp, source }
      const assistantTurn = { id: turnId(), role: 'assistant' as const, text: '', timestamp }
      const historyTurnsSent = Math.min(session.turns.length, demoVisualConfig.followUpHistoryTurns)
      session.turns.push(userTurn, assistantTurn)
      visualListeners.forEach((listener) => listener({
        type: 'status', status: 'sending', operation: 'follow-up', session: sessionView(),
        requestDebug: {
          model: demoVisualConfig.model, modelLabel: demoVisualConfig.modelLabel, timestamp, source: 'follow-up',
          imageAttached: true, imageMime: 'image/png', imageDataUrlPrefix: 'data:image/png;base64', imageDataUrlLength: 118,
          previewPresent: true, detectedQuestion: session.turns[0]?.text ?? '', recentContext: 'Demo transcript context.', manualQuestion: '',
          textPromptChars: question.length + 300, maxTokens: demoVisualConfig.maxTokens, temperature: demoVisualConfig.temperature,
          visualSessionId: session.id, followUpEnabled: true, turnCount: session.turns.length,
          usingPreviousScreenshot: true, historyTurnsSent, latestFollowUpQuestion: question
        }
      }))
      const answer = `Follow-up answer: ${question} The same screenshot is reused for this concise explanation.`
      visualListeners.forEach((listener) => listener({ type: 'status', status: 'streaming', operation: 'follow-up', session: sessionView() }))
      assistantTurn.text = answer
      visualListeners.forEach((listener) => listener({ type: 'chunk', text: answer, turnId: assistantTurn.id }))
      visualListeners.forEach((listener) => listener({ type: 'status', status: 'complete', operation: 'follow-up', session: sessionView() }))
      return { ok: true }
    },
    cancelVisualAnswer: async () => {
      visualListeners.forEach((listener) => listener({ type: 'status', status: 'idle' }))
    },
    openScreenRecordingSettings: async () => ({ ok: true }),
    getStealth: async () => false,
    toggleStealth: async () => false,
    onStealthToggle: () => () => undefined,
    onVisualAskScreenShortcut: () => () => undefined,
    onVisualVoiceFollowUpShortcut: () => () => undefined,
    onSttEvent: (listener) => {
      sttListeners.add(listener)
      return () => sttListeners.delete(listener)
    },
    onAnswerEvent: (listener) => {
      answerListeners.add(listener)
      return () => answerListeners.delete(listener)
    },
    onTextContextEvent: (listener) => {
      textContextListeners.add(listener)
      return () => textContextListeners.delete(listener)
    },
    onVisualAnswerEvent: (listener) => {
      visualListeners.add(listener)
      return () => visualListeners.delete(listener)
    }
  }
}
