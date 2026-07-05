import { ChevronDown, ChevronUp, Sparkles, Target } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { QuestionDetection, TextContextSafeConfig, TextContextSnapshot } from '../types'
import { formatClock } from '../transcript'
import type { AutoAnswerUiStatus } from '../autoAnswerStatus'

interface DetectedQuestionPanelProps {
  detection: QuestionDetection | null
  autoAnswerEnabled: boolean
  requestStartedAt?: number
  autoStatus?: AutoAnswerUiStatus
  canAskNow?: boolean
  onAskNow?: () => void
  textContextConfig: TextContextSafeConfig
  textContext: TextContextSnapshot
  detailsDefault?: boolean
  showTextContextInline?: boolean
  showContextDebug?: boolean
}

const sourceLabel = {
  partial: 'Auto partial',
  final: 'Auto final',
  manual: 'Manual H'
}

const languageLabel = (language: QuestionDetection['language']) => language === 'ru' ? 'RU' : language === 'en' ? 'EN' : 'MIXED'

export function DetectedQuestionPanel({
  detection, autoAnswerEnabled, requestStartedAt, autoStatus, canAskNow = false, onAskNow = () => undefined,
  textContextConfig, textContext, detailsDefault = false, showTextContextInline = false, showContextDebug = false
}: DetectedQuestionPanelProps) {
  const [detailsOpen, setDetailsOpen] = useState(detailsDefault)
  useEffect(() => setDetailsOpen(detailsDefault), [detailsDefault])
  const questionDetected = Boolean(detection?.detected)
  const topic = textContext.session?.topicTitle || 'Current topic'
  const contextLabel = textContextConfig.enabled ? `Context ON · ${textContext.turnCount} turn${textContext.turnCount === 1 ? '' : 's'}` : 'Context OFF'
  const waitingTitle = autoStatus?.phase === 'listening' ? 'Listening for interviewer question…' : 'Waiting for interviewer question…'
  const waitingSubtext = !autoAnswerEnabled
    ? 'Auto Answer is off. Press H to ask last 15s.'
    : autoStatus?.phase === 'waiting-clearer' || autoStatus?.phase === 'waiting-final'
      ? autoStatus.message
    : autoStatus?.phase === 'listening'
      ? 'Listening now. Press H to ask the last 15s manually.'
      : 'Start listening or press H to ask last 15s.'
  const showAskNow = canAskNow && (!questionDetected || !autoAnswerEnabled || !requestStartedAt)
  return (
    <section className={`question-card${questionDetected ? ' question-card-active' : ' question-card-waiting'}${detailsOpen ? ' question-card-details-open' : ''}`} aria-label="Detected question">
      {questionDetected && detection ? (
        <div className="question-card-main">
          <div className="question-card-focus">
            <span className="question-card-eyebrow"><Target size={13} /> Detected question</span>
            <p className="question-card-question">{detection.questionText}</p>
          </div>
          <div className="question-card-actions">
            {showAskNow ? <button className="question-card-ask" onClick={onAskNow}><Sparkles size={12} /> Ask now</button> : null}
            <button className="question-card-details-toggle" onClick={() => setDetailsOpen((open) => !open)} aria-expanded={detailsOpen}>{detailsOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />} Details</button>
          </div>
          <div className="question-card-pills" aria-label="Question status">
            <span>{sourceLabel[detection.source]}</span>
            <span>{languageLabel(detection.language)}</span>
            <span>{(detection.confidence * 100).toFixed(0)}%</span>
            <span>{contextLabel}</span>
            {showTextContextInline && textContextConfig.enabled ? <span>{textContext.charCount} / {textContextConfig.maxChars} chars</span> : null}
          </div>
        </div>
      ) : (
        <div className="question-card-empty">
          <Target size={15} />
          <div><strong>{waitingTitle}</strong><span>{waitingSubtext}</span></div>
          {showAskNow ? <button className="question-card-ask" onClick={onAskNow}><Sparkles size={12} /> Ask now</button> : null}
        </div>
      )}
      {detailsOpen ? <div className="question-card-details">
        <dl>
          <div><dt>Source</dt><dd>{detection?.detected ? sourceLabel[detection.source] : autoAnswerEnabled ? 'Auto Answer ON' : 'Auto Answer OFF'}</dd></div>
          <div><dt>Confidence</dt><dd>{detection?.detected ? `${(detection.confidence * 100).toFixed(0)}%` : '—'}</dd></div>
          <div><dt>Language</dt><dd>{detection?.detected ? languageLabel(detection.language) : '—'}</dd></div>
          <div><dt>Detected</dt><dd>{detection?.detected ? formatClock(detection.detectedAt) : '—'}</dd></div>
          <div><dt>Request</dt><dd>{requestStartedAt ? formatClock(requestStartedAt) : '—'}</dd></div>
          <div><dt>Text context</dt><dd>{textContextConfig.enabled ? `${textContext.turnCount} / ${textContextConfig.maxTurns} turns · ${textContext.charCount} / ${textContextConfig.maxChars} chars` : 'OFF'}</dd></div>
          <div><dt>Topic</dt><dd>{topic}</dd></div>
          {detection?.reason || autoStatus?.reason ? <div><dt>Detection reason</dt><dd>{detection?.reason || autoStatus?.reason}</dd></div> : null}
          {detection?.rawSttSnippet ? <div className="question-card-raw"><dt>Raw snippet</dt><dd>{detection.rawSttSnippet}</dd></div> : null}
        </dl>
        {textContextConfig.debugEnabled && showContextDebug ? <details className="question-card-context-debug"><summary>Show safe text context</summary><pre>{textContext.compactContext || 'No text context yet.'}</pre></details> : null}
      </div> : null}
    </section>
  )
}
