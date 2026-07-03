import { describe, expect, it, vi } from 'vitest'
import { captureWithWindowHidden, type CaptureWindow } from './captureFlow'

const makeWindow = (overrides: Partial<Pick<CaptureWindow, 'isVisible' | 'isFocused' | 'isDestroyed'>> = {}) => ({
  isVisible: () => true,
  isFocused: () => true,
  isDestroyed: () => false,
  ...overrides,
  hide: vi.fn(),
  show: vi.fn()
})

describe('explicit Visual Answer capture flow', () => {
  it('hides, waits, captures, and restores a focused EchoDeck window', async () => {
    const window = makeWindow()
    const events: string[] = []
    window.hide.mockImplementation(() => events.push('hide'))
    window.show.mockImplementation(() => events.push('show'))

    const result = await captureWithWindowHidden({
      window,
      hideBeforeCapture: true,
      hideDelayMs: 200,
      wait: async (milliseconds) => { events.push(`wait:${milliseconds}`) },
      capture: async () => { events.push('capture'); return 'screenshot' }
    })

    expect(result).toBe('screenshot')
    expect(events).toEqual(['hide', 'wait:200', 'capture', 'show'])
  })

  it('restores the window when capture fails', async () => {
    const window = makeWindow()
    await expect(captureWithWindowHidden({
      window,
      hideBeforeCapture: true,
      hideDelayMs: 200,
      wait: async () => undefined,
      capture: async () => { throw new Error('capture failed') }
    })).rejects.toThrow('capture failed')
    expect(window.show).toHaveBeenCalledOnce()
  })

  it('does not hide EchoDeck when the feature is disabled or another app is focused', async () => {
    const disabledWindow = makeWindow()
    await captureWithWindowHidden({ window: disabledWindow, hideBeforeCapture: false, hideDelayMs: 200, capture: async () => 'ok' })
    expect(disabledWindow.hide).not.toHaveBeenCalled()

    const backgroundWindow = makeWindow({ isFocused: () => false })
    await captureWithWindowHidden({ window: backgroundWindow, hideBeforeCapture: true, hideDelayMs: 200, capture: async () => 'ok' })
    expect(backgroundWindow.hide).not.toHaveBeenCalled()
  })
})
