import { Check, Copy, LoaderCircle } from 'lucide-react'
import type { AnswerStatus, ProviderId } from '../types'

interface AnswerColumnProps {
  provider: ProviderId
  title: string
  sequence: string
  status: AnswerStatus
  text: string
  error?: string
  onCopy: () => void
}

const statusLabel: Record<AnswerStatus, string> = {
  idle: 'Ready', loading: 'Connecting', streaming: 'Streaming', done: 'Complete', error: 'Failed'
}

export function AnswerColumn({ title, sequence, status, text, error, onCopy }: AnswerColumnProps) {
  const busy = status === 'loading' || status === 'streaming'
  return (
    <article className="answer-column">
      <header className="answer-heading">
        <div><span className="section-index">{sequence}</span><h2>{title}</h2></div>
        <div className={`answer-status answer-status-${status}`}>
          {busy ? <LoaderCircle size={13} className="spinner" /> : status === 'done' ? <Check size={13} /> : <span className="mini-dot" />}
          {statusLabel[status]}
        </div>
      </header>
      <div className="answer-body" aria-live="polite">
        {error ? <p className="answer-error">{error}</p> : null}
        {!error && text ? <p>{text}<span className={busy ? 'stream-caret' : ''} /></p> : null}
        {!error && !text ? <p className="answer-placeholder">Ask from the recent transcript or type a question below.</p> : null}
      </div>
      <footer className="answer-footer">
        <button className="copy-answer" onClick={onCopy} disabled={!text}><Copy size={14} /> Copy answer</button>
      </footer>
    </article>
  )
}
