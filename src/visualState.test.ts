import { describe, expect, it } from 'vitest'
import { beginVisualAnswerRequest, reduceVisualAnswerEvent } from './visualState'

describe('visual answer state', () => {
  it('appends streamed chunks and tracks both latencies', () => {
    let state = beginVisualAnswerRequest(1000)
    state = reduceVisualAnswerEvent(state, { type: 'status', status: 'sending', screenshotPreview: 'data:image/jpeg;base64,x' }, 1100)
    state = reduceVisualAnswerEvent(state, { type: 'chunk', text: 'First ' }, 1400)
    state = reduceVisualAnswerEvent(state, { type: 'chunk', text: 'answer.' }, 1500)
    state = reduceVisualAnswerEvent(state, { type: 'status', status: 'complete' }, 1800)

    expect(state.text).toBe('First answer.')
    expect(state.firstTokenMs).toBe(400)
    expect(state.completeMs).toBe(800)
  })

  it('shows a timeout error in the visual state', () => {
    const state = reduceVisualAnswerEvent(beginVisualAnswerRequest(1000), {
      type: 'error',
      kind: 'timeout',
      message: 'Timed out waiting for the first visual answer token'
    }, 21000)

    expect(state).toMatchObject({ status: 'error', errorKind: 'timeout', completeMs: 20000 })
  })
})
