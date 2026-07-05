import { describe, expect, it } from 'vitest'
import { autoAnswerReadyStatus, autoAnswerStatusForDetection } from './autoAnswerStatus'
import { detectQuestion } from './questionDetector'
import { AutoAnswerGate } from './autoAnswer'

describe('Auto Answer UI status', () => {
  it('explains Start with Auto ON', () => {
    expect(autoAnswerReadyStatus(true).message).toBe('Listening for interviewer question…')
  })

  it('explains why transcript did not trigger an answer', () => {
    expect(autoAnswerStatusForDetection({ autoEnabled: true, detected: false, source: 'final', text: 'short', minChars: 20 }).message).toContain('too short')
    expect(autoAnswerStatusForDetection({ autoEnabled: true, detected: false, source: 'final', text: 'This is long enough but not a question', minChars: 20 }).message).toContain('No clear question')
    expect(autoAnswerStatusForDetection({ autoEnabled: true, detected: false, source: 'partial', text: 'This may become a complete question soon', minChars: 20 }).message).toContain('final transcript')
  })

  it('shows detected and disabled states explicitly', () => {
    expect(autoAnswerStatusForDetection({ autoEnabled: true, detected: true, source: 'final', text: 'Что такое Python?', minChars: 20 }).message).toContain('Question detected')
    expect(autoAnswerStatusForDetection({ autoEnabled: false, detected: false, source: 'final', text: '', minChars: 20 }).message).toContain('Auto Answer is OFF')
  })

  it('surfaces a concise detector rejection reason', () => {
    expect(autoAnswerStatusForDetection({
      autoEnabled: true,
      detected: false,
      source: 'final',
      text: 'громче',
      minChars: 20,
      reason: 'rejected-filler-noise'
    })).toEqual({
      phase: 'waiting-clearer',
      message: 'Ignored filler or conversational noise.',
      reason: 'rejected-filler-noise'
    })
  })

  it('sends a clear final interview question automatically', () => {
    const detection = detectQuestion({ source: 'final', text: 'Объясни разницу между REST API и GraphQL.', minChars: 20 })
    expect(detection.detected).toBe(true)
    expect(new AutoAnswerGate({ cooldownMs: 6000 }).plan(detection, 1000)).toMatchObject({ action: 'send' })
    expect(detectQuestion({ source: 'final', text: 'Что такое Python?', minChars: 20 }).detected).toBe(true)
  })
})
