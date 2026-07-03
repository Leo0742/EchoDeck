import { describe, expect, it, vi } from 'vitest'
import type { EchoDeckApi } from './types'
import { subscribeToVisualAskScreenShortcut, subscribeToVisualVoiceFollowUpShortcut } from './visualShortcut'

describe('Visual Answer renderer shortcut bridge', () => {
  it('triggers the shared Ask Screen callback for the main-process event', () => {
    let listener: (() => void) | undefined
    const removeListener = vi.fn()
    const api = {
      onVisualAskScreenShortcut: vi.fn((callback: () => void) => {
        listener = callback
        return removeListener
      })
    } as unknown as EchoDeckApi
    const askScreen = vi.fn()

    const unsubscribe = subscribeToVisualAskScreenShortcut(api, askScreen)
    listener?.()
    expect(askScreen).toHaveBeenCalledOnce()
    unsubscribe()
    expect(removeListener).toHaveBeenCalledOnce()
  })

  it('triggers the shared voice follow-up callback for the main-process event', () => {
    let listener: (() => void) | undefined
    const api = {
      onVisualVoiceFollowUpShortcut: vi.fn((callback: () => void) => {
        listener = callback
        return vi.fn()
      })
    } as unknown as EchoDeckApi
    const askFromSpeech = vi.fn()

    subscribeToVisualVoiceFollowUpShortcut(api, askFromSpeech)
    listener?.()
    expect(askFromSpeech).toHaveBeenCalledOnce()
  })
})
