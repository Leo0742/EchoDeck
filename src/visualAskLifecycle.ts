import type { VisualAnswerState } from './visualState'

export const VISUAL_CAPTURE_RESPONSE_TIMEOUT_MS = 2000
export const VISUAL_CAPTURE_RESPONSE_TIMEOUT_MESSAGE = 'Ask Screen was triggered, but no capture response was received.'

export function shouldShowVisualResponseTimeout(state: VisualAnswerState, requestedAt: number) {
  return state.requestedAt === requestedAt && state.status === 'capturing' && !state.hasScreenshot
}
