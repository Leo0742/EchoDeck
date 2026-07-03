import { Check, Copy, LoaderCircle } from 'lucide-react'
import { modelsForMode } from '../answerModels'
import type { AnswerErrorKind, AnswerModel, AnswerStatus, AskSource, ProviderId } from '../types'
import { AnswerColumn } from './AnswerColumn'

export interface AnswerViewState {
  status: AnswerStatus
  text: string
  error?: string
  requestedAt?: number
  firstTokenMs?: number
  completeMs?: number
  failureKind?: AnswerErrorKind
  source?: AskSource
}

export type AnswerViewStates = Record<ProviderId, AnswerViewState>

interface AnswerWorkspaceProps {
  models: AnswerModel[]
  answers: AnswerViewStates
  benchmarkMode: boolean
  onCopy: (text: string, label: string) => void
}

const emptyAnswer = (): AnswerViewState => ({ status: 'idle', text: '' })
const latency = (milliseconds?: number) => milliseconds === undefined ? '—' : `${(milliseconds / 1000).toFixed(1)}s`
const statusLabel: Record<AnswerStatus, string> = {
  idle: 'Ready', loading: 'Connecting', streaming: 'Streaming', done: 'Complete', error: 'Failed'
}

function BenchmarkStatus({ answer }: { answer: AnswerViewState }) {
  const busy = answer.status === 'loading' || answer.status === 'streaming'
  return (
    <span className={`benchmark-status answer-status-${answer.status}`}>
      {busy ? <LoaderCircle size={12} className="spinner" /> : answer.status === 'done' ? <Check size={12} /> : <span className="mini-dot" />}
      {answer.failureKind === 'timeout' ? 'Timeout' : statusLabel[answer.status]}
    </span>
  )
}

export function BenchmarkResultsTable({ models, answers, onCopy }: Omit<AnswerWorkspaceProps, 'benchmarkMode'>) {
  return (
    <section className="benchmark-results" aria-label="Benchmark model comparison">
      <header className="benchmark-heading">
        <div><span className="section-index">02</span><h2>Benchmark comparison</h2></div>
        <span>{models.length} models</span>
      </header>
      <div className="benchmark-table-scroll">
        <table className="benchmark-table">
          <thead>
            <tr><th>Model</th><th>Status</th><th>First token</th><th>Complete</th><th>Answer preview</th><th><span className="sr-only">Actions</span></th></tr>
          </thead>
          <tbody>
            {models.map((model) => {
              const answer = answers[model.id] ?? emptyAnswer()
              const displayText = answer.error || answer.text
              return (
                <tr key={model.id}>
                  <th scope="row"><span className="benchmark-model-index">{String(model.slot).padStart(2, '0')}</span>{model.label}</th>
                  <td><BenchmarkStatus answer={answer} /></td>
                  <td className="benchmark-metric">{latency(answer.firstTokenMs)}</td>
                  <td className="benchmark-metric">{latency(answer.completeMs)}</td>
                  <td className={answer.error ? 'benchmark-preview benchmark-preview-error' : 'benchmark-preview'}>
                    <span>{displayText || 'Waiting for answer…'}</span>
                    {displayText ? (
                      <details>
                        <summary>Full answer</summary>
                        <p>{displayText}</p>
                      </details>
                    ) : null}
                  </td>
                  <td>
                    <button className="copy-answer benchmark-copy" onClick={() => onCopy(answer.text, model.label)} disabled={!answer.text} aria-label={`Copy ${model.label} answer`}>
                      <Copy size={14} /> Copy
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export function AnswerWorkspace({ models, answers, benchmarkMode, onCopy }: AnswerWorkspaceProps) {
  const visibleModels = modelsForMode(models, benchmarkMode)
  if (benchmarkMode) return <BenchmarkResultsTable models={visibleModels} answers={answers} onCopy={onCopy} />

  return (
    <section className="answers-grid" style={{ '--answer-columns': visibleModels.length } as React.CSSProperties} aria-label="Parallel answers">
      {visibleModels.map((model) => (
        <AnswerColumn
          key={model.id}
          title={model.label}
          sequence={String(model.slot + 1).padStart(2, '0')}
          {...(answers[model.id] ?? emptyAnswer())}
          onCopy={() => onCopy(answers[model.id]?.text ?? '', model.label)}
        />
      ))}
    </section>
  )
}
