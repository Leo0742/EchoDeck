import { ChevronDown, ChevronUp, Radio } from 'lucide-react'
import type { PartialTranscript, TranscriptSegment } from '../types'
import { TranscriptPane } from './TranscriptPane'

interface TranscriptStripProps {
  segments: TranscriptSegment[]
  partial: PartialTranscript | null
  listening: boolean
  expanded: boolean
  onToggle: () => void
}

export function TranscriptStrip({ segments, partial, listening, expanded, onToggle }: TranscriptStripProps) {
  const recent = [...segments.slice(-2).map((segment) => segment.text), ...(partial?.text ? [partial.text] : [])].slice(-2)
  const segmentLabel = segments.length ? `${segments.length} segment${segments.length === 1 ? '' : 's'}` : 'Ready'
  return (
    <section className={`transcript-dock${expanded ? ' transcript-dock-expanded' : ''}`}>
      <button className="transcript-strip" onClick={onToggle} aria-expanded={expanded}>
        <Radio size={13} />
        <strong>Transcript · {segmentLabel} · {listening ? 'Listening' : 'Idle'}</strong>
        {!expanded && recent.length ? <em>{recent.join(' · ')}</em> : null}
        {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
      {expanded ? <TranscriptPane segments={segments} partial={partial} /> : null}
    </section>
  )
}
