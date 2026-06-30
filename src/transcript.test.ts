import { describe, expect, it } from 'vitest'
import { rollingTranscript, upsertSegment } from './transcript'

describe('rollingTranscript', () => {
  it('keeps only recent final segments and includes the active partial', () => {
    const now = 1_000_000
    const text = rollingTranscript([
      { id: 'old', timestampStart: now - 30_000, text: 'old statement' },
      { id: 'recent', timestampStart: now - 8_000, text: 'What is closure?' }
    ], { timestamp: now, text: 'Could you give an example?' }, 15, now)

    expect(text).toBe('What is closure?\nCould you give an example?')
  })
})

describe('upsertSegment', () => {
  it('replaces a normalized segment without duplicating it', () => {
    const initial = [{ id: '1', timestampStart: 1, text: 'twenty two' }]
    expect(upsertSegment(initial, { id: '1', timestampStart: 1, text: '22' })).toEqual([
      { id: '1', timestampStart: 1, text: '22' }
    ])
  })
})
