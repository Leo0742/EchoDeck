import { Radio } from 'lucide-react'
import type { PartialTranscript, TranscriptSegment } from '../types'
import { formatClock } from '../transcript'

interface TranscriptPaneProps {
  segments: TranscriptSegment[]
  partial: PartialTranscript | null
}

export function TranscriptPane({ segments, partial }: TranscriptPaneProps) {
  return (
    <section className="transcript-pane" aria-label="Live transcript">
      <div className="pane-heading">
        <div>
          <span className="section-index">01</span>
          <h1>Live transcript</h1>
        </div>
        <div className="legend"><span className="legend-dot" /> Final <span className="legend-dot partial-dot" /> Partial</div>
      </div>
      <div className="transcript-scroll" aria-live="polite">
        {segments.length === 0 && !partial ? (
          <div className="empty-state">
            <Radio size={23} />
            <strong>Your transcript will appear here</strong>
            <span>Press Start, allow microphone access, and begin speaking.</span>
          </div>
        ) : null}
        {segments.map((segment) => (
          <div className="transcript-line" key={segment.id}>
            <time>{formatClock(segment.timestampStart)}</time>
            <p>{segment.text}</p>
          </div>
        ))}
        {partial ? (
          <div className="transcript-line transcript-partial">
            <time>{formatClock(partial.timestamp)}</time>
            <p>{partial.text}</p>
          </div>
        ) : null}
      </div>
      <footer className="pane-footer">
        <span><i className="legend-dot" /> {segments.length} final {segments.length === 1 ? 'segment' : 'segments'}</span>
        <span>{partial ? 'Listening…' : 'Waiting for speech'}</span>
      </footer>
    </section>
  )
}
