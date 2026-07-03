import { describe, expect, it, vi } from 'vitest'
import type { GlobalShortcutAdapter } from './visualShortcut'
import { registerTextNewTopicShortcut } from './textContextShortcut'

describe('Text context New topic shortcut', () => {
  it('registers, triggers, and unregisters the configured accelerator', () => {
    let callback: (() => void) | undefined
    const adapter: GlobalShortcutAdapter = {
      register: vi.fn((_accelerator, nextCallback) => { callback = nextCallback; return true }),
      unregister: vi.fn()
    }
    const onTriggered = vi.fn()
    const registration = registerTextNewTopicShortcut(adapter, 'CommandOrControl+Shift+N', onTriggered)
    callback?.()
    expect(onTriggered).toHaveBeenCalledOnce()
    expect(registration.diagnostic.registeredShortcut).toBe('CommandOrControl+Shift+N')
    registration.dispose()
    expect(adapter.unregister).toHaveBeenCalledWith('CommandOrControl+Shift+N')
  })

  it('reports unavailable registration without throwing', () => {
    const adapter: GlobalShortcutAdapter = { register: vi.fn(() => false), unregister: vi.fn() }
    const registration = registerTextNewTopicShortcut(adapter, 'CommandOrControl+Shift+N', vi.fn())
    expect(registration.diagnostic.registeredShortcut).toBe('')
    expect(registration.diagnostic.registrationError).toContain('unavailable')
  })
})
