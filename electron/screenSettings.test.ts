import { describe, expect, it, vi } from 'vitest'
import { openScreenRecordingSettings, SCREEN_RECORDING_SETTINGS_URL } from './screenSettings'

describe('Screen Recording settings action', () => {
  it('opens the fixed macOS Screen Capture privacy URL', async () => {
    const openExternal = vi.fn(async () => undefined)
    await expect(openScreenRecordingSettings(openExternal)).resolves.toBe(SCREEN_RECORDING_SETTINGS_URL)
    expect(openExternal).toHaveBeenCalledOnce()
    expect(openExternal).toHaveBeenCalledWith(SCREEN_RECORDING_SETTINGS_URL)
  })
})
