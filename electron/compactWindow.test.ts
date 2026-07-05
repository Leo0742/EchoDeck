import { describe, expect, it, vi } from 'vitest'
import { CompactWindowController, handleCompactModeSet, type WindowBounds } from './compactWindow'

describe('CompactWindowController', () => {
  it('stores the full bounds, applies compact bounds, and restores the full window', () => {
    const full: WindowBounds = { x: 80, y: 60, width: 1480, height: 920 }
    let current = full
    const setBounds = vi.fn((bounds: WindowBounds) => { current = bounds })
    const setMinimumSize = vi.fn()
    const controller = new CompactWindowController({ compactWidth: 1000, compactHeight: 560 })
    const target = { getBounds: () => current, setBounds, setMinimumSize }

    controller.set(target, true)
    expect(current).toEqual({ x: 80, y: 60, width: 1000, height: 560 })
    expect(setMinimumSize).toHaveBeenLastCalledWith(720, 420)

    controller.set(target, false)
    expect(current).toEqual(full)
    expect(setMinimumSize).toHaveBeenLastCalledWith(1040, 680)
  })

  it('does not overwrite saved full bounds on duplicate compact requests', () => {
    let current = { x: 10, y: 20, width: 1400, height: 900 }
    const target = {
      getBounds: () => current,
      setBounds: (bounds: WindowBounds) => { current = bounds },
      setMinimumSize: vi.fn()
    }
    const controller = new CompactWindowController({ compactWidth: 920, compactHeight: 520 })
    controller.set(target, true)
    current = { ...current, width: 800, height: 500 }
    controller.set(target, true)
    controller.set(target, false)
    expect(current).toEqual({ x: 10, y: 20, width: 1400, height: 900 })
  })

  it('returns a safe IPC result when the main window is unavailable', () => {
    const controller = new CompactWindowController({ compactWidth: 1000, compactHeight: 560 })
    expect(handleCompactModeSet(controller, null, true)).toEqual({ ok: false, error: 'Main window is unavailable' })
  })
})
