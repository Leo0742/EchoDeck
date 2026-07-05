import type { QuestionSource } from './types'

export type AutoAnswerUiPhase = 'idle' | 'listening' | 'waiting-clearer' | 'waiting-final' | 'detected' | 'sending' | 'streaming' | 'complete' | 'off'

export interface AutoAnswerUiStatus {
  phase: AutoAnswerUiPhase
  message: string
  reason?: string
}

export const autoAnswerReadyStatus = (listening: boolean): AutoAnswerUiStatus => listening
  ? { phase: 'listening', message: 'Listening for interviewer question…' }
  : { phase: 'idle', message: 'Press Start to begin live transcription and automatic answers.' }

export function autoAnswerStatusForDetection(options: {
  autoEnabled: boolean
  detected: boolean
  source: QuestionSource
  text: string
  minChars: number
  reason?: string
}): AutoAnswerUiStatus {
  if (!options.autoEnabled) return { phase: 'off', message: 'Auto Answer is OFF. Use Ask now to send recent speech manually.' }
  if (options.detected) return { phase: 'detected', message: 'Question detected, preparing answer…', reason: options.reason }
  const rejectionMessages: Record<string, string> = {
    'rejected-household-command': 'Ignored household command.',
    'rejected-filler-noise': 'Ignored filler or conversational noise.',
    'rejected-answer-like': 'Speech sounds like an answer, not an interviewer prompt.',
    'rejected-too-short-no-context': 'Short follow-up needs previous text or visual context.',
    'rejected-visual-follow-up-no-context': 'Visual follow-up needs an active screenshot session.',
    'rejected-no-interview-signal': 'No interview or technical prompt signal detected.',
    'rejected-empty': 'No speech detected yet.'
  }
  const rejectionMessage = options.reason ? rejectionMessages[options.reason] : undefined
  if (rejectionMessage) return { phase: 'waiting-clearer', message: rejectionMessage, reason: options.reason }
  const length = options.text.trim().replace(/\s+/g, ' ').length
  if (length < options.minChars) return { phase: 'waiting-clearer', message: 'Speech is too short for a reliable question.', reason: options.reason }
  if (options.source === 'partial') return { phase: 'waiting-final', message: 'Waiting for final transcript…', reason: options.reason }
  return { phase: 'waiting-clearer', message: 'No clear question detected yet.', reason: options.reason }
}
