import { Check, Copy, LoaderCircle } from 'lucide-react'
import type { AnswerErrorKind, AnswerStatus, AskSource } from '../types'
import { AnswerContent } from './AnswerContent'

interface AnswerColumnProps {
  title: string
  sequence: string
  status: AnswerStatus
  text: string
  error?: string
  firstTokenMs?: number
  completeMs?: number
  failureKind?: AnswerErrorKind
  source?: AskSource
  onCopy: () => void
}

const statusLabel: Record<AnswerStatus, string> = {
  idle: 'Ready', loading: 'Connecting', streaming: 'Streaming', done: 'Complete', error: 'Failed'
}

const latency = (milliseconds: number) => `${(milliseconds / 1000).toFixed(1)}s`
const sourceLabel: Partial<Record<AskSource, string>> = {
  'auto-partial': 'Auto partial',
  'auto-final': 'Auto final',
  manual: 'Manual H',
  transcript: 'Manual buffer'
}

export function AnswerColumn({ title, sequence, status, text, error, firstTokenMs, completeMs, failureKind, source, onCopy }: AnswerColumnProps) {
  const busy = status === 'loading' || status === 'streaming'
  return (
    <article className="answer-column">
      <header className="answer-heading">
        <div><span className="section-index">{sequence}</span><h2>{title}</h2></div>
        <div className={`answer-status answer-status-${status}`}>
          {busy ? <LoaderCircle size={13} className="spinner" /> : status === 'done' ? <Check size={13} /> : <span className="mini-dot" />}
          {failureKind === 'timeout' ? 'Timeout' : statusLabel[status]}
        </div>
      </header>
      <div className="answer-body" aria-live="polite">
        {error ? <p className="answer-error">{error}</p> : null}
        {!error && text ? <div className="answer-rendered"><AnswerContent text={text} />{busy ? <span className="stream-caret" /> : null}</div> : null}
        {!error && !text ? <p className="answer-placeholder">Ask from the recent transcript or type a question below.</p> : null}
      </div>
      <footer className="answer-footer">
        <div className="answer-latency" aria-label="Provider latency">
          {source ? <span>{sourceLabel[source]}</span> : null}
          {firstTokenMs !== undefined ? <span>first {latency(firstTokenMs)}</span> : null}
          {completeMs !== undefined ? <span>complete {latency(completeMs)}</span> : null}
          {failureKind ? <span>{failureKind}</span> : null}
        </div>
        <button className="copy-answer" onClick={onCopy} disabled={!text}><Copy size={14} /> Copy answer</button>
      </footer>
    </article>
  )
}
