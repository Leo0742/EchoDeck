import { describe, expect, it } from 'vitest'
import { selectPreferredSessionAnswer, TextSessionStore } from './textSession'
import { VisualSessionStore } from './visualSession'

const createStore = (dedupeWindowMs = 6000) => {
  let id = 0
  let now = new Date('2026-07-02T10:00:00.000Z')
  return {
    store: new TextSessionStore({ createId: () => `id-${++id}`, now: () => now }, dedupeWindowMs),
    advance: (milliseconds: number) => { now = new Date(now.getTime() + milliseconds) }
  }
}

describe('TextSessionStore', () => {
  it('creates a session on the first question and includes it in compact context', () => {
    const { store } = createStore()
    store.addQuestion('What is dependency injection?')
    const snapshot = store.snapshot(true, 6, 2500)
    expect(snapshot.session?.topicTitle).toBe('What is dependency injection?')
    expect(snapshot.compactContext).toContain('User: What is dependency injection?')
  })

  it('includes previous answers for a follow-up and clears on New topic', () => {
    const { store, advance } = createStore()
    const first = store.addQuestion('What is dependency injection?')
    store.storeAnswer(first.questionTurnId, { modelId: 'yandex-pro', modelLabel: 'YandexGPT 5.1 Pro', text: 'It supplies dependencies externally.', successful: true })
    advance(7000)
    store.addQuestion('What are the pros and cons of this?')
    expect(store.snapshot(true, 6, 2500).compactContext).toContain('It supplies dependencies externally.')
    store.clear()
    expect(store.snapshot(true, 6, 2500)).toMatchObject({ turnCount: 0, charCount: 0 })
  })

  it('limits history by turns and characters', () => {
    const { store, advance } = createStore(0)
    for (let index = 0; index < 8; index += 1) {
      store.addQuestion(`Question ${index} ${'x'.repeat(80)}`)
      advance(1)
    }
    const snapshot = store.snapshot(true, 3, 240)
    expect(snapshot.turnCount).toBeLessThanOrEqual(3)
    expect(snapshot.charCount).toBeLessThanOrEqual(240)
    expect(snapshot.compactContext).toContain('Question 7')
  })

  it('custom mode keeps more than 40 turns when below the 20000 character limit', () => {
    const { store, advance } = createStore(0)
    for (let index = 0; index < 60; index += 1) {
      store.addQuestion(`Short interview question ${index}`)
      advance(1)
    }
    const snapshot = store.snapshot(true, 999, 20000)
    expect(snapshot.turnCount).toBe(60)
    expect(snapshot.charCount).toBeLessThanOrEqual(20000)
  })

  it('uses 20000 characters as the real safety limit for long sessions', () => {
    const { store, advance } = createStore(0)
    for (let index = 0; index < 60; index += 1) {
      store.addQuestion(`Long interview question ${index} ${'x'.repeat(500)}`)
      advance(1)
    }
    const snapshot = store.snapshot(true, 999, 20000)
    expect(snapshot.turnCount).toBeLessThan(60)
    expect(snapshot.charCount).toBeLessThanOrEqual(20000)
    expect(snapshot.compactContext).toContain('Long interview question 59')
  })

  it('returns no session context when TEXT_CONTEXT_ENABLED is false', () => {
    const { store } = createStore()
    store.addQuestion('This should remain internal while disabled.')
    expect(store.snapshot(false, 999, 20000)).toEqual({ enabled: false, compactContext: '', turnCount: 0, charCount: 0 })
  })

  it('deduplicates the normalized same question within the cooldown', () => {
    const { store } = createStore()
    expect(store.addQuestion('Explain REST API?').added).toBe(true)
    expect(store.addQuestion(' explain REST API ' ).added).toBe(false)
    expect(store.get()?.turns.filter((turn) => turn.role === 'user')).toHaveLength(1)
  })

  it('stores one preferred successful answer and falls back from Pro to Lite', () => {
    expect(selectPreferredSessionAnswer([
      { modelId: 'yandex-lite', modelLabel: 'Lite', text: 'Lite answer', successful: true },
      { modelId: 'yandex-pro', modelLabel: 'Pro', text: 'Pro answer', successful: true },
      { modelId: 'polza-qwen3-max', modelLabel: 'Qwen', text: 'Qwen answer', successful: true }
    ])?.modelId).toBe('yandex-pro')
    expect(selectPreferredSessionAnswer([
      { modelId: 'yandex-pro', modelLabel: 'Pro', text: '', successful: false },
      { modelId: 'yandex-lite', modelLabel: 'Lite', text: 'Lite answer', successful: true }
    ])?.modelId).toBe('yandex-lite')
    expect(selectPreferredSessionAnswer([
      { modelId: 'yandex-pro', modelLabel: 'Pro', text: '', successful: false }
    ])).toBeUndefined()
  })

  it('does not store failed answers', () => {
    const { store } = createStore()
    const question = store.addQuestion('Explain event sourcing.')
    expect(store.storeAnswer(question.questionTurnId, { modelId: 'yandex-pro', modelLabel: 'Pro', text: '', successful: false })).toBe(false)
    expect(store.get()?.turns).toHaveLength(1)
  })

  it('stores only one assistant turn for a question', () => {
    const { store } = createStore()
    const question = store.addQuestion('Explain CQRS.')
    expect(store.storeAnswer(question.questionTurnId, { modelId: 'yandex-pro', modelLabel: 'Pro', text: 'First selected answer.', successful: true })).toBe(true)
    expect(store.storeAnswer(question.questionTurnId, { modelId: 'yandex-lite', modelLabel: 'Lite', text: 'Second answer.', successful: true })).toBe(false)
    expect(store.get()?.turns.filter((turn) => turn.role === 'assistant')).toHaveLength(1)
  })

  it('clears text context without touching a separate visual session', () => {
    const { store } = createStore()
    store.addQuestion('Explain this architecture.')
    const visual = new VisualSessionStore({ createId: () => 'visual-id', now: () => new Date('2026-07-02T10:00:00.000Z') })
    visual.create({
      imageDataUrl: 'data:image/jpeg;base64,PRIVATE', previewDataUrl: 'data:image/jpeg;base64,PREVIEW',
      initialDetectedQuestion: 'Explain the diagram.', initialRecentContext: '', initialManualQuestion: '',
      source: 'button', initialUserText: 'Explain the diagram.'
    })
    store.clear()
    expect(store.get()).toBeUndefined()
    expect(visual.get()?.imageDataUrl).toContain('PRIVATE')
  })
})
