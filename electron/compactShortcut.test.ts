import { describe, expect, it, vi } from 'vitest'
import { compactShortcutLog, registerCompactShortcut, sendCompactModeShortcut } from './compactShortcut'
import type { GlobalShortcutAdapter } from './visualShortcut'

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

describe('Compact Mode global shortcut', () => {
  it('attempts Cmd/Ctrl+Shift+C and sends renderer IPC', () => {
    const target = { send: vi.fn() }
    const { adapter, callbacks } = adapterWith({ 'CommandOrControl+Shift+C': true })
    const registration = registerCompactShortcut(
      adapter,
      'CommandOrControl+Shift+C',
      'CommandOrControl+Option+C',
      () => sendCompactModeShortcut(target)
    )

    expect(adapter.register).toHaveBeenCalledWith('CommandOrControl+Shift+C', expect.any(Function))
    expect(registration.diagnostic.registeredShortcut).toBe('CommandOrControl+Shift+C')
    callbacks.get('CommandOrControl+Shift+C')?.()
    expect(target.send).toHaveBeenCalledWith('compact-mode:shortcut')
  })

  it('registers and reports the fallback when the primary conflicts', () => {
    const { adapter } = adapterWith({ 'CommandOrControl+Option+C': true })
    const registration = registerCompactShortcut(adapter, 'CommandOrControl+Shift+C', 'CommandOrControl+Option+C', vi.fn())

    expect(adapter.register).toHaveBeenNthCalledWith(1, 'CommandOrControl+Shift+C', expect.any(Function))
    expect(adapter.register).toHaveBeenNthCalledWith(2, 'CommandOrControl+Option+C', expect.any(Function))
    expect(registration.diagnostic).toMatchObject({ registeredShortcut: 'CommandOrControl+Option+C', fallbackUsed: true })
    expect(compactShortcutLog(registration.diagnostic)).toMatchObject({ registeredShortcut: 'CommandOrControl+Option+C', fallbackUsed: true })
  })
})
