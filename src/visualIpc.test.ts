import { describe, expect, it } from 'vitest'
import { VISUAL_ASK_CHANNEL, VISUAL_EVENT_CHANNEL, VISUAL_SHORTCUT_CHANNEL } from './visualIpc'

describe('Visual Answer IPC contract', () => {
  it('keeps preload, main, and renderer on stable Ask Screen channels', () => {
    expect(VISUAL_ASK_CHANNEL).toBe('visual-answer:ask')
    expect(VISUAL_EVENT_CHANNEL).toBe('visual-answer:event')
    expect(VISUAL_SHORTCUT_CHANNEL).toBe('visual:ask-screen-shortcut')
  })
})
