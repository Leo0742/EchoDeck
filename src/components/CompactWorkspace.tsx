import { Fragment, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Check, CircleStop, Columns3, Copy, FilePlus2, LoaderCircle, Maximize2, Mic, RotateCcw, ScanSearch } from 'lucide-react'
import type { AnswerModel, AnswerStatus, AppStatus, VisualSafeConfig } from '../types'
import type { AnswerViewState, AnswerViewStates } from './AnswerWorkspace'
import type { VisualAnswerState } from '../visualState'
import { latestVisualAnswer } from './VisualAnswerPanel'
import { normalizePreviewDataUrl } from '../previewDataUrl'
import { formatShortcutBadge } from '../visualShortcut'
import { compactGridTemplate, loadCompactWidths, resetCompactWidths, resizeCompactPair, saveCompactWidths } from '../compactWorkspaceLayout'

interface CompactWorkspaceProps {
  models: AnswerModel[]
  answers: AnswerViewStates
  visualConfig: VisualSafeConfig
  visualState: VisualAnswerState
  appStatus: AppStatus
  fontSize: number
  showVisualThumbnail: boolean
  shortcut: string
  onExit: () => void
  onStart: () => void
  onStop: () => void
  onNewTopic: () => void
  onAskScreen: () => void
  onVoiceVisualFollowUp: () => void
  onCopy: (text: string, label: string) => void
}

export interface CompactTextTarget {
  key: 'yandex-pro' | 'qwen3-max'
  label: string
  model?: AnswerModel
}

const normalized = (value?: string) => value?.trim().toLowerCase() ?? ''

export function selectCompactTextModels(models: AnswerModel[]): CompactTextTarget[] {
  const yandex = models.find((model) => model.id === 'yandex-pro')
    ?? models.find((model) => normalized(model.label).includes('yandexgpt 5.1 pro'))
  const qwen = models.find((model) => model.provider === 'polza' && normalized(model.model) === 'qwen/qwen3-max')
    ?? models.find((model) => model.id === 'polza-qwen3-max' && !model.model)
    ?? models.find((model) => normalized(model.label).includes('qwen3 max'))
  return [
    { key: 'yandex-pro', label: 'YandexGPT 5.1 Pro', model: yandex },
    { key: 'qwen3-max', label: 'Polza Qwen3 Max', model: qwen }
  ]
}

export const compactTextCopyPayload = (target: CompactTextTarget, answers: AnswerViewStates) => ({
  text: target.model ? answers[target.model.id]?.text ?? '' : '',
  label: target.label
})

const answerStatusLabel = (answer: AnswerViewState) => answer.failureKind === 'timeout'
  ? 'Timeout'
  : ({ idle: 'Ready', loading: 'Connecting', streaming: 'Streaming', done: 'Complete', error: 'Error' } satisfies Record<AnswerStatus, string>)[answer.status]

const visualStatusLabel = (state: VisualAnswerState) => state.errorKind === 'timeout'
  ? 'Timeout'
  : ({ idle: 'Ready', capturing: 'Connecting', sending: 'Connecting', streaming: 'Streaming', complete: 'Complete', error: 'Error' } as const)[state.status]

const latency = (milliseconds: number) => `${(milliseconds / 1000).toFixed(1)}s`
const emptyAnswer: AnswerViewState = { status: 'idle', text: '' }

function CompactStatus({ status, busy, complete }: { status: string; busy?: boolean; complete?: boolean }) {
  return <span className={`compact-card-status compact-status-${status.toLowerCase()}`}>
    {busy ? <LoaderCircle size={12} className="spinner" /> : complete ? <Check size={12} /> : <span className="mini-dot" />}
    {status}
  </span>
}

function CompactTextCard({ target, answer, onCopy }: { target: CompactTextTarget; answer: AnswerViewState; onCopy: () => void }) {
  const status = answerStatusLabel(answer)
  const busy = answer.status === 'loading' || answer.status === 'streaming'
  return <article className="compact-answer-card" data-compact-output={target.key} data-compact-resizable-panel>
    <header><h2>{target.model?.label ?? target.label}</h2><CompactStatus status={target.model ? status : 'Error'} busy={busy} complete={answer.status === 'done'} /></header>
    <div className="compact-answer-scroll" aria-live="polite">
      {!target.model ? <p className="compact-card-error">{target.label} is not configured.</p> : null}
      {target.model && answer.error ? <p className="compact-card-error">{answer.error}</p> : null}
      {target.model && !answer.error ? <p>{answer.text || 'Waiting for answer…'}{answer.text && busy ? <span className="stream-caret" /> : null}</p> : null}
    </div>
    <footer>
      <span>{answer.firstTokenMs !== undefined ? `first ${latency(answer.firstTokenMs)}` : 'first —'} · {answer.completeMs !== undefined ? `complete ${latency(answer.completeMs)}` : 'complete —'}</span>
      <button onClick={onCopy} disabled={!answer.text} aria-label={`Copy ${target.label} answer`}><Copy size={13} /> Copy</button>
    </footer>
  </article>
}

function CompactVisualCard({ config, state, showThumbnail, onAskScreen, onVoiceFollowUp, onCopy }: {
  config: VisualSafeConfig
  state: VisualAnswerState
  showThumbnail: boolean
  onAskScreen: () => void
  onVoiceFollowUp: () => void
  onCopy: (answer: string) => void
}) {
  const configured = normalized(config.model) === 'openai/gpt-4o' || (!config.model && normalized(config.modelLabel).includes('gpt-4o vision'))
  const answer = latestVisualAnswer(state)
  const preview = normalizePreviewDataUrl(state.screenshotPreview)
  const busy = state.status === 'capturing' || state.status === 'sending' || state.status === 'streaming'
  const status = configured ? visualStatusLabel(state) : 'Error'
  return <article className="compact-answer-card compact-visual-card" data-compact-output="gpt-4o-vision" data-compact-resizable-panel>
    <header><h2>{configured ? config.modelLabel : 'Polza GPT-4o Vision'}</h2><CompactStatus status={status} busy={busy} complete={state.status === 'complete'} /></header>
    <div className="compact-answer-scroll" aria-live="polite">
      {!configured ? <p className="compact-card-error">Polza GPT-4o Vision is not configured.</p> : null}
      {configured && state.hasScreenshot && showThumbnail && preview ? <img className="compact-visual-thumbnail" src={preview} alt="Last captured screen thumbnail" /> : null}
      {configured && state.error ? <p className="compact-card-error">{state.error}</p> : null}
      {configured && !state.error ? <p>{answer || (busy ? 'Working on the screenshot…' : 'Waiting for answer…')}{answer && busy ? <span className="stream-caret" /> : null}</p> : null}
      {configured && !state.hasScreenshot && !busy ? <button className="button button-visual compact-inline-action" onClick={onAskScreen}><ScanSearch size={13} /> Ask Screen</button> : null}
    </div>
    <footer>
      <span>{state.firstTokenMs !== undefined ? `first ${latency(state.firstTokenMs)}` : 'first —'} · {state.completeMs !== undefined ? `complete ${latency(state.completeMs)}` : 'complete —'}</span>
      <div>{state.hasScreenshot ? <button onClick={onVoiceFollowUp} disabled={busy}><Mic size={13} /> From speech</button> : null}<button onClick={() => onCopy(answer)} disabled={!answer} aria-label="Copy Polza GPT-4o Vision answer"><Copy size={13} /> Copy</button></div>
    </footer>
  </article>
}

const appStatusLabel: Record<AppStatus, string> = { idle: 'Ready', listening: 'Listening', reconnecting: 'Connecting', error: 'Error' }

export function compactListeningControl(status: AppStatus, onStart: () => void, onStop: () => void) {
  const active = status === 'listening' || status === 'reconnecting'
  return active ? { label: 'Stop', handler: onStop } : { label: 'Start', handler: onStart }
}

export function CompactWorkspace(props: CompactWorkspaceProps) {
  const targets = selectCompactTextModels(props.models)
  const visualBusy = props.visualState.status === 'capturing' || props.visualState.status === 'sending' || props.visualState.status === 'streaming'
  const [widths, setWidths] = useState<number[] | null>(() => typeof localStorage === 'undefined' ? null : loadCompactWidths(localStorage))
  const gridRef = useRef<HTMLDivElement>(null)
  const listeningControl = compactListeningControl(props.appStatus, props.onStart, props.onStop)
  const startResize = (index: number, event: ReactPointerEvent) => {
    event.preventDefault()
    const panels = [...(gridRef.current?.querySelectorAll<HTMLElement>('[data-compact-resizable-panel]') ?? [])]
    const current = widths ?? panels.map((panel) => panel.getBoundingClientRect().width)
    const startX = event.clientX
    const move = (moveEvent: PointerEvent) => setWidths(resizeCompactPair(current, index, moveEvent.clientX - startX))
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      setWidths((latest) => { if (latest && typeof localStorage !== 'undefined') saveCompactWidths(localStorage, latest); return latest })
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end, { once: true })
  }
  const resetLayout = () => {
    if (typeof localStorage !== 'undefined') resetCompactWidths(localStorage)
    setWidths(null)
  }
  return <main className="compact-workspace" style={{ '--compact-font-size': `${props.fontSize}px` } as React.CSSProperties}>
    <header className="compact-mini-bar">
      <div><Columns3 size={15} /><strong>EchoDeck Compact</strong><span className={`compact-app-status compact-app-status-${props.appStatus}`}>{appStatusLabel[props.appStatus]}</span></div>
      <nav aria-label="Compact mode controls">
        <button className={props.appStatus === 'listening' || props.appStatus === 'reconnecting' ? 'button' : 'button button-primary'} onClick={listeningControl.handler}>{props.appStatus === 'listening' || props.appStatus === 'reconnecting' ? <CircleStop size={13} /> : <Mic size={13} />} {listeningControl.label}</button>
        <button className="button" onClick={props.onNewTopic}><FilePlus2 size={13} /> New topic</button>
        <button className="button button-visual" onClick={props.onAskScreen} disabled={visualBusy}><ScanSearch size={13} /> Ask Screen</button>
        <button className="button compact-reset-layout" onClick={resetLayout} title="Reset compact column widths" aria-label="Reset compact layout"><RotateCcw size={13} /></button>
        <button className="button button-primary compact-full-view" onClick={props.onExit}><Maximize2 size={13} /> Full View <kbd>{formatShortcutBadge(props.shortcut)}</kbd></button>
      </nav>
    </header>
    <section className="compact-cards-scroll" aria-label="Compact answers">
      <div className="compact-cards" ref={gridRef} style={{ gridTemplateColumns: compactGridTemplate(widths) }}>
        {targets.map((target, index) => <Fragment key={target.key}><CompactTextCard target={target} answer={target.model ? props.answers[target.model.id] ?? emptyAnswer : emptyAnswer} onCopy={() => { const payload = compactTextCopyPayload(target, props.answers); props.onCopy(payload.text, payload.label) }} /><div className="compact-column-resizer" role="separator" aria-label={`Resize after ${target.label}`} onPointerDown={(event) => startResize(index, event)} /></Fragment>)}
        <CompactVisualCard config={props.visualConfig} state={props.visualState} showThumbnail={props.showVisualThumbnail} onAskScreen={props.onAskScreen} onVoiceFollowUp={props.onVoiceVisualFollowUp} onCopy={(answer) => props.onCopy(answer, 'Polza GPT-4o Vision')} />
      </div>
    </section>
  </main>
}
