import type { PartialTranscript, TranscriptSegment } from './types'

export function rollingTranscript(
  segments: TranscriptSegment[],
  partial: PartialTranscript | null,
  seconds: number,
  now = Date.now()
) {
  const cutoff = now - seconds * 1000
  const selected = segments.filter((segment) => (segment.timestampEnd ?? segment.timestampStart) >= cutoff)
  const lines = selected.map((segment) => segment.text.trim()).filter(Boolean)
  if (partial?.text.trim()) lines.push(partial.text.trim())
  return lines.join('\n')
}

export function fullTranscript(segments: TranscriptSegment[], partial: PartialTranscript | null) {
  const lines = segments.map((segment) => segment.text.trim()).filter(Boolean)
  if (partial?.text.trim()) lines.push(partial.text.trim())
  return lines.join('\n')
}

export function upsertSegment(segments: TranscriptSegment[], incoming: TranscriptSegment) {
  const index = segments.findIndex((segment) => (
    segment.id === incoming.id
    || (
      Math.abs(segment.timestampStart - incoming.timestampStart) < 250
      && Math.abs((segment.timestampEnd ?? segment.timestampStart) - (incoming.timestampEnd ?? incoming.timestampStart)) < 250
    )
  ))
  if (index === -1) return [...segments, incoming]
  const next = [...segments]
  next[index] = incoming
  return next
}

export function promotePartial(
  segments: TranscriptSegment[],
  partial: PartialTranscript | null,
  timestampEnd = Date.now()
) {
  const text = partial?.text.trim()
  if (!partial || !text) return segments
  return upsertSegment(segments, {
    id: `stopped-${partial.timestamp}`,
    timestampStart: partial.timestamp,
    timestampEnd,
    text
  })
}

export function formatClock(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).format(timestamp)
}
