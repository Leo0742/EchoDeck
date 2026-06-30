export type AppStatus = 'idle' | 'listening' | 'reconnecting' | 'error'

export type ProviderId = 'yandex-pro' | 'yandex-lite' | 'polza'
export type AnswerStatus = 'idle' | 'loading' | 'streaming' | 'done' | 'error'

export interface TranscriptSegment {
  id: string
  timestampStart: number
  timestampEnd?: number
  text: string
}

export interface PartialTranscript {
  timestamp: number
  text: string
}

export interface SafeConfig {
  answerHotkey: string
  transcriptWindowSeconds: number
  sampleRate: number
  language: string
  missing: string[]
}

export type SttEvent =
  | { type: 'status'; status: AppStatus; message?: string }
  | { type: 'partial'; partial: PartialTranscript | null }
  | { type: 'final'; segment: TranscriptSegment }
  | { type: 'error'; message: string }

export type AnswerEvent =
  | { provider: ProviderId; type: 'status'; status: AnswerStatus }
  | { provider: ProviderId; type: 'chunk'; text: string }
  | { provider: ProviderId; type: 'error'; message: string }

export interface AskRequest {
  source: 'transcript' | 'manual'
  text: string
}

export interface EchoDeckApi {
  getConfig: () => Promise<SafeConfig>
  requestMicrophone: () => Promise<boolean>
  startTranscription: () => Promise<{ ok: boolean; error?: string }>
  stopTranscription: () => Promise<void>
  sendAudio: (pcm: ArrayBuffer) => void
  ask: (request: AskRequest) => Promise<{ ok: boolean; error?: string }>
  onSttEvent: (callback: (event: SttEvent) => void) => () => void
  onAnswerEvent: (callback: (event: AnswerEvent) => void) => () => void
}
