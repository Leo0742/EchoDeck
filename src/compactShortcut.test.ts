import { describe, expect, it, vi } from 'vitest'
import { formatShortcutBadge, subscribeToCompactModeShortcut } from './visualShortcut'
import type { EchoDeckApi } from './types'

describe('Compact Mode renderer shortcut', () => {
  it('receives IPC and invokes the same toggle callback used by the button', () => {
    let listener: (() => void) | undefined
    const api = {
      onCompactModeShortcut: vi.fn((callback: () => void) => {
        listener = callback
        return () => { listener = undefined }
      })
    } as unknown as EchoDeckApi
    const sharedToggle = vi.fn()

    const dispose = subscribeToCompactModeShortcut(api, sharedToggle)
    listener?.()
    expect(sharedToggle).toHaveBeenCalledOnce()
    dispose()
    expect(listener).toBeUndefined()
  })

  it('formats primary and fallback badges for each platform', () => {
    expect(formatShortcutBadge('CommandOrControl+Shift+C', true)).toBe('Cmd+Shift+C')
    expect(formatShortcutBadge('CommandOrControl+Shift+C', false)).toBe('Ctrl+Shift+C')
    expect(formatShortcutBadge('CommandOrControl+Option+C', true)).toBe('Cmd+Option+C')
  })
})
