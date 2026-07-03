import { useEffect, useState } from 'react'
import { AlertTriangle, Check, Copy, Eye, LoaderCircle, Maximize2, Mic, Send, Square, X } from 'lucide-react'
import type { VisualSafeConfig } from '../types'
import type { VisualAnswerState } from '../visualState'
import { normalizePreviewDataUrl } from '../previewDataUrl'
import { latestVisualAnswer, visualSessionLabel } from './VisualAnswerPanel'

interface CompactVisualColumnProps {
  config: VisualSafeConfig
  state: VisualAnswerState
  previewDefaultExpanded: boolean
  showDebug: boolean
  onAskScreen: () => void
  onCopy: (answer: string) => void
  onCancel: () => void
  onFollowUp: (question: string) => Promise<boolean>
  onVoiceFollowUp: () => void
}

export function VisualEmptyState({ state, onAskScreen }: Pick<CompactVisualColumnProps, 'state' | 'onAskScreen'>) {
  const busy = state.status === 'capturing' || state.status === 'sending' || state.status === 'streaming'
  if (state.status === 'error') return (
    <div className="visual-column-empty visual-column-empty-error">
      <AlertTriangle size={22} /><strong>Ask Screen failed</strong><span role="alert">{state.error || 'Visual capture failed.'}</span>
      <button className="button button-visual" onClick={onAskScreen}>Try again</button>
    </div>
  )
  if (busy) return (
    <div className="visual-column-empty visual-column-empty-busy">
      <LoaderCircle size={22} className="spinner" /><strong>{visualSessionLabel(state)}</strong><span>Waiting for screen capture response…</span>
      <button className="button button-visual" onClick={onAskScreen} disabled>Ask Screen</button>
    </div>
  )
  return <div className="visual-column-empty"><Eye size={22} /><strong>No screenshot yet</strong><span>Press Ask Screen or Cmd+Shift+S</span><button className="button button-visual" onClick={onAskScreen}>Ask Screen</button></div>
}

export function CompactVisualColumn(props: CompactVisualColumnProps) {
  const { config, state } = props
  const busy = ['capturing', 'sending', 'streaming'].includes(state.status)
  const answer = latestVisualAnswer(state)
  const preview = normalizePreviewDataUrl(state.screenshotPreview)
  const [question, setQuestion] = useState('')
  const [previewOpen, setPreviewOpen] = useState(props.previewDefaultExpanded)
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    if (!focused) return
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setFocused(false) }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [focused])
  const submit = async () => {
    const clean = question.trim()
    if (!clean || !state.hasScreenshot || busy) return
    if (await props.onFollowUp(clean)) setQuestion('')
  }
  const content = (
    <>
      <header className="visual-column-heading">
        <div><span className="section-index">04</span><h2>{config.modelLabel}</h2></div>
        <span>{visualSessionLabel(state)}</span>
        <div>
          {busy ? <LoaderCircle size={12} className="spinner" /> : state.status === 'complete' ? <Check size={12} /> : null}
          {busy ? <button onClick={props.onCancel} aria-label="Cancel Visual Answer"><Square size={12} /></button> : null}
          <button onClick={() => setFocused((value) => !value)}>{focused ? <X size={13} /> : <Maximize2 size={13} />}{focused ? 'Back to Live' : 'Expand'}</button>
          <button onClick={() => props.onCopy(answer)} disabled={!answer}><Copy size={13} /> Copy</button>
        </div>
      </header>
      {!state.hasScreenshot ? <VisualEmptyState state={state} onAskScreen={props.onAskScreen} /> : (
        <div className="visual-column-body">
          <div className="visual-preview-compact">
            {preview ? <img src={preview} alt="Last captured screen preview" /> : <span>Preview unavailable</span>}
            <button onClick={() => setPreviewOpen((value) => !value)}>Preview</button>
          </div>
          {previewOpen && preview ? <div className="visual-preview-popover"><button onClick={() => setPreviewOpen(false)}><X size={13} /> Close preview</button><img src={preview} alt="Expanded screen preview" /></div> : null}
          <div className="visual-latest-answer" aria-live="polite">{state.error ? <p className="answer-error">{state.error}</p> : <p>{answer || (busy ? 'Working on the screenshot…' : 'Visual answer will appear here.')}</p>}</div>
          <form className="visual-column-followup" onSubmit={(event) => { event.preventDefault(); void submit() }}>
            <textarea value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask about this screenshot…" aria-label="Visual follow-up question" rows={2} disabled={busy} />
            <div><button className="button" type="submit" disabled={busy || !question.trim()}><Send size={13} /> Follow-up</button><button className="button button-visual" type="button" onClick={props.onVoiceFollowUp} disabled={busy}><Mic size={13} /> From speech</button></div>
          </form>
          {props.showDebug && state.requestDebug ? <details className="visual-column-debug"><summary>Debug / payload details</summary><pre>{JSON.stringify({ ...state.requestDebug, imageDataUrlLength: state.requestDebug.imageDataUrlLength }, null, 2)}</pre></details> : null}
        </div>
      )}
    </>
  )
  return <article className={`visual-workspace-column${focused ? ' visual-workspace-focused' : ''}`} role={focused ? 'dialog' : undefined} aria-label={focused ? 'Expanded Visual Answer' : undefined} data-resizable-panel>{content}</article>
}
