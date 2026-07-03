import { describe, expect, it, vi } from 'vitest'
import { registerVisualShortcut, registerVisualVoiceFollowUpShortcut, sendVisualAskScreenShortcut, sendVisualVoiceFollowUpShortcut, type GlobalShortcutAdapter } from './visualShortcut'

function adapterWith(results: Record<string, boolean>) {
  const callbacks = new Map<string, () => void>()
  const adapter: GlobalShortcutAdapter = {
    register: vi.fn((accelerator, callback) => {
      callbacks.set(accelerator, callback)
      return results[accelerator] ?? false
    }),
    unregister: vi.fn()
  }
  return { adapter, callbacks }
}

describe('Visual Answer global shortcut', () => {
  it('registers the primary shortcut', () => {
    const { adapter } = adapterWith({ 'CommandOrControl+Shift+S': true })
    const registration = registerVisualShortcut(adapter, 'CommandOrControl+Shift+S', 'CommandOrControl+Option+S', vi.fn())

    expect(registration.diagnostic).toMatchObject({
      registeredShortcut: 'CommandOrControl+Shift+S',
      fallbackUsed: false
    })
    expect(adapter.register).toHaveBeenCalledTimes(1)
  })

  it('uses the fallback when the primary shortcut is unavailable', () => {
    const { adapter } = adapterWith({ 'CommandOrControl+Option+S': true })
    const registration = registerVisualShortcut(adapter, 'CommandOrControl+Shift+S', 'CommandOrControl+Option+S', vi.fn())

    expect(registration.diagnostic.registeredShortcut).toBe('CommandOrControl+Option+S')
    expect(registration.diagnostic.fallbackUsed).toBe(true)
    expect(registration.diagnostic.registrationError).toContain('Primary shortcut')
  })

  it('reports an unavailable state when both shortcuts fail', () => {
    const { adapter } = adapterWith({})
    const registration = registerVisualShortcut(adapter, 'CommandOrControl+Shift+S', 'CommandOrControl+Option+S', vi.fn())

    expect(registration.diagnostic.registeredShortcut).toBe('')
    expect(registration.diagnostic.registrationError).toContain('Fallback shortcut')
  })

  it('sends the visual ask event callback when pressed', () => {
    const target = { send: vi.fn() }
    const { adapter, callbacks } = adapterWith({ 'CommandOrControl+Shift+S': true })
    registerVisualShortcut(adapter, 'CommandOrControl+Shift+S', 'CommandOrControl+Option+S', () => sendVisualAskScreenShortcut(target))

    callbacks.get('CommandOrControl+Shift+S')?.()
    expect(target.send).toHaveBeenCalledWith('visual:ask-screen-shortcut')
  })

  it('unregisters the active shortcut during cleanup', () => {
    const { adapter } = adapterWith({ 'CommandOrControl+Shift+S': true })
    const registration = registerVisualShortcut(adapter, 'CommandOrControl+Shift+S', 'CommandOrControl+Option+S', vi.fn())

    registration.dispose()
    registration.dispose()
    expect(adapter.unregister).toHaveBeenCalledOnce()
    expect(adapter.unregister).toHaveBeenCalledWith('CommandOrControl+Shift+S')
  })
})

describe('Voice visual follow-up global shortcut', () => {
  it('registers, sends the renderer event, and unregisters on cleanup', () => {
    const target = { send: vi.fn() }
    const { adapter, callbacks } = adapterWith({ 'CommandOrControl+Shift+V': true })
    const registration = registerVisualVoiceFollowUpShortcut(
      adapter,
      'CommandOrControl+Shift+V',
      () => sendVisualVoiceFollowUpShortcut(target)
    )

    expect(registration.diagnostic.registeredShortcut).toBe('CommandOrControl+Shift+V')
    callbacks.get('CommandOrControl+Shift+V')?.()
    expect(target.send).toHaveBeenCalledWith('visual:voice-follow-up-shortcut')
    registration.dispose()
    expect(adapter.unregister).toHaveBeenCalledWith('CommandOrControl+Shift+V')
  })

  it('reports a registration warning without throwing', () => {
    const { adapter } = adapterWith({})
    const registration = registerVisualVoiceFollowUpShortcut(adapter, 'CommandOrControl+Shift+V', vi.fn())
    expect(registration.diagnostic.registeredShortcut).toBe('')
    expect(registration.diagnostic.registrationError).toContain('unavailable')
  })
})
