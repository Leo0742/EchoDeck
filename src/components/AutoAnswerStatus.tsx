import { Bot, Sparkles } from 'lucide-react'
import type { AutoAnswerUiStatus } from '../autoAnswerStatus'

interface AutoAnswerStatusProps {
  status: AutoAnswerUiStatus
  canAskNow: boolean
  onAskNow: () => void
}

export function AutoAnswerStatus({ status, canAskNow, onAskNow }: AutoAnswerStatusProps) {
  return (
    <div className={`auto-answer-status auto-answer-${status.phase}`} role="status" aria-live="polite">
      <Bot size={13} />
      <strong>Auto Answer</strong>
      <span>{status.message}</span>
      {canAskNow ? <button className="auto-ask-now" onClick={onAskNow}><Sparkles size={12} /> Ask now</button> : null}
    </div>
  )
}
