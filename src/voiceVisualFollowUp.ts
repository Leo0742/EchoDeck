import type { PartialTranscript, QuestionDetection, TranscriptSegment } from './types'
import { rollingTranscript } from './transcript'

const MAX_VOICE_FOLLOW_UP_CHARS = 500

const cleanSpeech = (value: string | undefined) => (value ?? '').replace(/\s+/g, ' ').trim()

const limitSpeech = (value: string, preferLatest = false) => {
  if (value.length <= MAX_VOICE_FOLLOW_UP_CHARS) return value
  return preferLatest ? value.slice(-MAX_VOICE_FOLLOW_UP_CHARS).trimStart() : value.slice(0, MAX_VOICE_FOLLOW_UP_CHARS).trimEnd()
}

const meaningful = (value: string) => value.length >= 4

export interface VoiceVisualFollowUpInput {
  currentQuestion: QuestionDetection | null
  segments: TranscriptSegment[]
  partial: PartialTranscript | null
  windowSeconds: number
  now?: number
}

export type VoiceVisualFollowUpSelection = {
  question: string
  source: 'detected-question' | 'latest-final' | 'partial' | 'recent-window'
}

export function selectVoiceVisualFollowUp(input: VoiceVisualFollowUpInput): VoiceVisualFollowUpSelection | null {
  const now = input.now ?? Date.now()
  const cutoff = now - Math.max(1, input.windowSeconds) * 1000
  const detected = cleanSpeech(input.currentQuestion?.questionText)
  if (input.currentQuestion?.detected && input.currentQuestion.detectedAt >= cutoff && meaningful(detected)) {
    return { question: limitSpeech(detected), source: 'detected-question' }
  }

  const latestFinal = input.segments
    .filter((segment) => (segment.timestampEnd ?? segment.timestampStart) >= cutoff)
    .reduce<TranscriptSegment | undefined>((latest, segment) => {
      if (!latest) return segment
      return (segment.timestampEnd ?? segment.timestampStart) > (latest.timestampEnd ?? latest.timestampStart) ? segment : latest
    }, undefined)
  const finalText = cleanSpeech(latestFinal?.text)
  if (meaningful(finalText)) return { question: limitSpeech(finalText), source: 'latest-final' }

  const partialText = cleanSpeech(input.partial?.text)
  if (input.partial && input.partial.timestamp >= cutoff && meaningful(partialText)) {
    return { question: limitSpeech(partialText), source: 'partial' }
  }

  const recent = cleanSpeech(rollingTranscript(input.segments, input.partial, input.windowSeconds, now))
  return meaningful(recent) ? { question: limitSpeech(recent, true), source: 'recent-window' } : null
}
