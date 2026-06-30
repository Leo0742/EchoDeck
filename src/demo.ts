import type { AnswerEvent, EchoDeckApi, SafeConfig, SttEvent, TranscriptSegment } from './types'

const now = Date.now()
export const demoSegments: TranscriptSegment[] = [
  ['Good morning everyone, thanks for joining.', 45],
  ['Today we’ll review Q2 results and the roadmap.', 39],
  ['Revenue grew 18 percent year over year, driven by enterprise adoption.', 32],
  ['Churn improved to 2.1 percent, down from 3.4.', 25],
  ['We launched Slack and Microsoft Teams integrations this quarter.', 18],
  ['Looking ahead, our focus is reliability, international expansion, and AI features.', 11],
  ['What AI features are coming next, and when should we expect a beta?', 5]
].map(([text, seconds], index) => ({
  id: `demo-${index}`,
  text: String(text),
  timestampStart: now - Number(seconds) * 1000
}))

const demoAnswers = {
  'yandex-pro': 'The beta is planned for the next product cycle. It will focus on faster summaries and multilingual transcript tools, with timing confirmed after reliability testing.',
  'yandex-lite': 'The next AI features are faster summaries and multilingual transcripts. A beta is expected after the current reliability work is complete.',
  polza: 'The team is preparing summary and multilingual transcript features. The beta date is not final yet, but it should follow the reliability milestone.'
}

export function createDemoApi(): EchoDeckApi {
  const sttListeners = new Set<(event: SttEvent) => void>()
  const answerListeners = new Set<(event: AnswerEvent) => void>()
  const config: SafeConfig = {
    answerHotkey: 'H', transcriptWindowSeconds: 15, sampleRate: 16000, language: 'en-US', missing: []
  }

  return {
    getConfig: async () => config,
    requestMicrophone: async () => true,
    startTranscription: async () => {
      sttListeners.forEach((listener) => listener({ type: 'status', status: 'listening' }))
      return { ok: true }
    },
    stopTranscription: async () => {
      sttListeners.forEach((listener) => listener({ type: 'status', status: 'idle' }))
    },
    sendAudio: () => undefined,
    ask: async () => {
      for (const [provider, text] of Object.entries(demoAnswers)) {
        const id = provider as keyof typeof demoAnswers
        answerListeners.forEach((listener) => listener({ provider: id, type: 'status', status: 'streaming' }))
        answerListeners.forEach((listener) => listener({ provider: id, type: 'chunk', text }))
        answerListeners.forEach((listener) => listener({ provider: id, type: 'status', status: 'done' }))
      }
      return { ok: true }
    },
    onSttEvent: (listener) => {
      sttListeners.add(listener)
      return () => sttListeners.delete(listener)
    },
    onAnswerEvent: (listener) => {
      answerListeners.add(listener)
      return () => answerListeners.delete(listener)
    }
  }
}
