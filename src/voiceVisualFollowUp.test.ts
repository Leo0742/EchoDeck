import { describe, expect, it } from 'vitest'
import { selectVoiceVisualFollowUp } from './voiceVisualFollowUp'

const now = 10_000

describe('voice visual follow-up selection', () => {
  it('prefers a recent current detected question', () => {
    const selection = selectVoiceVisualFollowUp({
      currentQuestion: {
        detected: true, confidence: 0.9, language: 'en', source: 'final', questionText: 'Explain the second block.',
        recentContext: '', rawSttSnippet: '', detectedAt: now - 1000
      },
      segments: [{ id: '1', timestampStart: now - 500, text: 'Fallback final text.' }],
      partial: { timestamp: now - 100, text: 'Fallback partial.' },
      windowSeconds: 15,
      now
    })

    expect(selection).toEqual({ question: 'Explain the second block.', source: 'detected-question' })
  })

  it('falls back to the latest recent final transcript segment', () => {
    const selection = selectVoiceVisualFollowUp({
      currentQuestion: null,
      segments: [
        { id: 'old', timestampStart: now - 5000, text: 'First question.' },
        { id: 'new', timestampStart: now - 1000, text: 'What does the blue arrow mean?' }
      ],
      partial: { timestamp: now - 100, text: 'Partial fallback.' },
      windowSeconds: 15,
      now
    })

    expect(selection).toEqual({ question: 'What does the blue arrow mean?', source: 'latest-final' })
  })

  it('uses a meaningful partial and caps speech at 500 characters', () => {
    const selection = selectVoiceVisualFollowUp({
      currentQuestion: null,
      segments: [],
      partial: { timestamp: now - 100, text: `Please explain ${'this part '.repeat(80)}` },
      windowSeconds: 15,
      now
    })

    expect(selection?.source).toBe('partial')
    expect(selection?.question.length).toBeLessThanOrEqual(500)
  })

  it('ignores stale or empty speech', () => {
    expect(selectVoiceVisualFollowUp({
      currentQuestion: null,
      segments: [{ id: 'stale', timestampStart: now - 20_000, text: 'Stale question.' }],
      partial: null,
      windowSeconds: 15,
      now
    })).toBeNull()
  })
})
