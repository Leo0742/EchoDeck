import type { QuestionSource } from './types'

export type AutoAnswerUiPhase = 'idle' | 'listening' | 'waiting-clearer' | 'waiting-final' | 'detected' | 'sending' | 'streaming' | 'complete' | 'off'

export interface AutoAnswerUiStatus {
  phase: AutoAnswerUiPhase
  message: string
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
}): AutoAnswerUiStatus {
  if (!options.autoEnabled) return { phase: 'off', message: 'Auto Answer is OFF. Use Ask now to send recent speech manually.' }
  if (options.detected) return { phase: 'detected', message: 'Question detected, preparing answer…' }
  const length = options.text.trim().replace(/\s+/g, ' ').length
  if (length < options.minChars) return { phase: 'waiting-clearer', message: 'Speech is too short for a reliable question.' }
  if (options.source === 'partial') return { phase: 'waiting-final', message: 'Waiting for final transcript…' }
  return { phase: 'waiting-clearer', message: 'No clear question detected yet.' }
}
