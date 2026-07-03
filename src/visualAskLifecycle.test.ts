import { describe, expect, it } from 'vitest'
import { beginVisualAnswerRequest, reduceVisualAnswerEvent } from './visualState'
import { VISUAL_CAPTURE_RESPONSE_TIMEOUT_MESSAGE, VISUAL_CAPTURE_RESPONSE_TIMEOUT_MS, shouldShowVisualResponseTimeout } from './visualAskLifecycle'

describe('Ask Screen response watchdog', () => {
  it('uses the required two-second visible failure', () => {
    expect(VISUAL_CAPTURE_RESPONSE_TIMEOUT_MS).toBe(2000)
    expect(VISUAL_CAPTURE_RESPONSE_TIMEOUT_MESSAGE).toBe('Ask Screen was triggered, but no capture response was received.')
  })

  it('fires only while the same request is still awaiting its first capture response', () => {
    const capturing = beginVisualAnswerRequest(1000)
    expect(shouldShowVisualResponseTimeout(capturing, 1000)).toBe(true)
    expect(shouldShowVisualResponseTimeout(capturing, 999)).toBe(false)

    const sending = reduceVisualAnswerEvent(capturing, { type: 'status', status: 'sending' }, 1100)
    expect(shouldShowVisualResponseTimeout(sending, 1000)).toBe(false)
  })
})
