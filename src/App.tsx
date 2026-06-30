import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Radio } from 'lucide-react'
import { MicrophoneCapture } from './audio'
import { createDemoApi, demoSegments } from './demo'
import { AnswerColumn } from './components/AnswerColumn'
import { QuestionBar } from './components/QuestionBar'
import { Toolbar } from './components/Toolbar'
import { TranscriptPane } from './components/TranscriptPane'
import { fullTranscript, rollingTranscript, upsertSegment } from './transcript'
import type { AnswerStatus, AppStatus, PartialTranscript, ProviderId, SafeConfig, TranscriptSegment } from './types'

interface AnswerState { status: AnswerStatus; text: string; error?: string }
type Answers = Record<ProviderId, AnswerState>

const emptyAnswers = (): Answers => ({
  'yandex-pro': { status: 'idle', text: '' },
  'yandex-lite': { status: 'idle', text: '' },
  polza: { status: 'idle', text: '' }
})

const isDemo = new URLSearchParams(window.location.search).has('demo')
const api = window.echodeck ?? (isDemo ? createDemoApi() : undefined)

export function App() {
  const [config, setConfig] = useState<SafeConfig>({ answerHotkey: 'H', transcriptWindowSeconds: 15, sampleRate: 16000, language: 'en-US', missing: [] })
  const [status, setStatus] = useState<AppStatus>('idle')
  const [statusMessage, setStatusMessage] = useState('')
  const [segments, setSegments] = useState<TranscriptSegment[]>(isDemo ? demoSegments : [])
  const [partial, setPartial] = useState<PartialTranscript | null>(isDemo ? { timestamp: Date.now(), text: 'We are also considering a smaller closed beta for interview practice…' } : null)
  const [answers, setAnswers] = useState<Answers>(emptyAnswers)
  const [notice, setNotice] = useState('')
  const microphone = useRef(new MicrophoneCapture())
  const segmentsRef = useRef(segments)
  const partialRef = useRef(partial)

  useEffect(() => { segmentsRef.current = segments }, [segments])
  useEffect(() => { partialRef.current = partial }, [partial])

  useEffect(() => {
    if (!api) {
      setNotice('Electron bridge unavailable. Run this app with npm run dev.')
      return
    }
    void api.getConfig().then(setConfig)
    const offStt = api.onSttEvent((event) => {
      if (event.type === 'status') {
        setStatus(event.status)
        setStatusMessage(event.message ?? '')
      } else if (event.type === 'partial') {
        setPartial(event.partial)
      } else if (event.type === 'final') {
        setSegments((current) => upsertSegment(current, event.segment))
      } else {
        setStatus('error')
        setStatusMessage(event.message)
        setNotice(event.message)
      }
    })
    const offAnswers = api.onAnswerEvent((event) => {
      setAnswers((current) => {
        const answer = current[event.provider]
        if (event.type === 'status') {
          return { ...current, [event.provider]: { ...answer, status: event.status, ...(event.status === 'loading' ? { text: '', error: undefined } : {}) } }
        }
        if (event.type === 'chunk') {
          return { ...current, [event.provider]: { ...answer, text: answer.text + event.text, error: undefined } }
        }
        return { ...current, [event.provider]: { ...answer, status: 'error', error: event.message } }
      })
    })
    return () => { offStt(); offAnswers() }
  }, [])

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
    } catch (error) {
      await api.stopTranscription()
      setStatus('error')
      setNotice(error instanceof Error ? error.message : String(error))
    }
  }, [config.sampleRate])

  const stop = useCallback(async () => {
    await microphone.current.stop()
    await api?.stopTranscription()
    setStatus('idle')
  }, [])

  useEffect(() => () => { void microphone.current.stop(); void api?.stopTranscription() }, [])

  const ask = useCallback(async (source: 'transcript' | 'manual', text: string) => {
    if (!api) return
    setNotice('')
    if (!text.trim()) {
      setNotice(source === 'transcript' ? 'The recent transcript buffer is empty.' : 'Type a question first.')
      return
    }
    setAnswers(emptyAnswers())
    const result = await api.ask({ source, text })
    if (!result.ok) setNotice(result.error ?? 'Could not start answer requests')
  }, [])

  const askRecent = useCallback(() => {
    const text = rollingTranscript(segmentsRef.current, partialRef.current, config.transcriptWindowSeconds)
    void ask('transcript', text)
  }, [ask, config.transcriptWindowSeconds])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.matches('input, textarea, [contenteditable="true"]')) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key.toUpperCase() !== config.answerHotkey) return
      event.preventDefault()
      askRecent()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [askRecent, config.answerHotkey])

  const transcript = useMemo(() => fullTranscript(segments, partial), [segments, partial])
  const copy = (text: string, label: string) => {
    if (!text) { setNotice(`Nothing to copy from ${label}.`); return }
    void navigator.clipboard.writeText(text).then(() => setNotice(`${label} copied.`))
  }

  const answerColumns: Array<{ id: ProviderId; title: string; sequence: string }> = [
    { id: 'yandex-pro', title: 'YandexGPT Pro', sequence: '02' },
    { id: 'yandex-lite', title: 'YandexGPT Lite', sequence: '03' },
    { id: 'polza', title: 'Polza GPT-5.5', sequence: '04' }
  ]

  const busy = Object.values(answers).some((answer) => answer.status === 'loading' || answer.status === 'streaming')

  return (
    <main className="app-shell">
      <div className="title-region" aria-hidden="true"><Radio size={14} /> EchoDeck <span>/ live answer workspace</span></div>
      <Toolbar
        status={status}
        statusMessage={statusMessage}
        onStart={() => void start()}
        onStop={() => void stop()}
        onCopy={() => copy(transcript, 'Transcript')}
        onClear={() => { setSegments([]); setPartial(null); setNotice('Transcript cleared.') }}
        onAskRecent={askRecent}
        windowSeconds={config.transcriptWindowSeconds}
        hotkey={config.answerHotkey}
      />

      <div className="status-stack">
        {config.missing.length ? (
          <div className="setup-banner"><AlertTriangle size={15} /> Setup required: {config.missing.join(', ')}. Add them to <code>.env</code>.</div>
        ) : null}
        {notice ? <div className="notice" role="status">{notice}<button onClick={() => setNotice('')}>Dismiss</button></div> : null}
      </div>

      <div className="workspace">
        <TranscriptPane segments={segments} partial={partial} />
        <section className="answers-grid" aria-label="Parallel answers">
          {answerColumns.map((column) => (
            <AnswerColumn
              key={column.id}
              provider={column.id}
              title={column.title}
              sequence={column.sequence}
              {...answers[column.id]}
              onCopy={() => copy(answers[column.id].text, column.title)}
            />
          ))}
        </section>
      </div>
      <QuestionBar onAsk={(question) => void ask('manual', question)} disabled={busy} />
    </main>
  )
}
