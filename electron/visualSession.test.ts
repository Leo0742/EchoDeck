import { describe, expect, it } from 'vitest'
import { formatVisualHistory, limitVisualHistory, VisualSessionStore } from './visualSession'

const createStore = () => {
  let id = 0
  return new VisualSessionStore({
    createId: () => `id-${++id}`,
    now: () => new Date('2026-07-02T10:00:00.000Z')
  })
}

const newSession = (imageDataUrl = 'data:image/jpeg;base64,PRIVATE_IMAGE') => ({
  imageDataUrl,
  previewDataUrl: 'data:image/jpeg;base64,PREVIEW',
  initialDetectedQuestion: 'Explain the diagram.',
  initialRecentContext: 'The interviewer asked about queues.',
  initialManualQuestion: '',
  source: 'button' as const,
  initialUserText: 'Explain the diagram.'
})

describe('VisualSessionStore', () => {
  it('creates a session and keeps the full screenshot only in main-process state', () => {
    const store = createStore()
    const session = store.create(newSession())
    expect(session.imageDataUrl).toContain('PRIVATE_IMAGE')
    expect(store.view()).toMatchObject({ id: session.id, hasScreenshot: true })
    expect(JSON.stringify(store.view())).not.toContain('PRIVATE_IMAGE')
  })

  it('replaces the previous session and clears its conversation on a new Ask Screen', () => {
    const store = createStore()
    const first = store.create(newSession('data:image/jpeg;base64,FIRST'))
    store.append('assistant', 'First answer')
    store.append('user', 'First follow-up')
    const second = store.create(newSession('data:image/jpeg;base64,SECOND'))

    expect(second.id).not.toBe(first.id)
    expect(store.get()?.imageDataUrl).toContain('SECOND')
    expect(store.get()?.turns).toHaveLength(1)
  })

  it('limits history by turn count and character budget', () => {
    const store = createStore()
    store.create(newSession())
    store.append('assistant', 'A'.repeat(20))
    store.append('user', 'B'.repeat(20))
    store.append('assistant', 'C'.repeat(20))
    const limited = limitVisualHistory(store.get()?.turns ?? [], 2, 25)

    expect(limited).toHaveLength(2)
    expect(limited.reduce((sum, turn) => sum + turn.text.length, 0)).toBeLessThanOrEqual(25)
    expect(formatVisualHistory(limited)).toContain('Assistant:')
  })

  it('preserves voice as safe turn metadata without exposing the screenshot', () => {
    const store = createStore()
    store.create(newSession())
    store.append('user', 'What does the arrow mean?', 'voice')

    expect(store.view()?.turns.at(-1)).toMatchObject({ role: 'user', source: 'voice' })
    expect(JSON.stringify(store.view())).not.toContain('PRIVATE_IMAGE')
  })
})
