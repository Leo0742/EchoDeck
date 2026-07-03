import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({
  app: { getName: () => 'EchoDeck' },
  desktopCapturer: { getSources: vi.fn() },
  screen: { getPrimaryDisplay: () => ({ id: 1, size: { width: 1440, height: 900 } }) },
  systemPreferences: { getMediaAccessStatus: () => 'unknown' }
}))

import {
  assertScreenCaptureAvailability,
  checkScreenCaptureAvailability,
  ScreenCapturePermissionError,
  SCREEN_PERMISSION_ERROR,
  selectCaptureDisplay,
  type AvailabilityDependencies
} from './screenCapture'

const usableSource = { thumbnail: { isEmpty: () => false } }
const emptySource = { thumbnail: { isEmpty: () => true } }

const dependencies = (overrides: Partial<AvailabilityDependencies> = {}): AvailabilityDependencies => ({
  getPermissionStatus: () => 'unknown',
  getSources: async () => [],
  getAppName: () => 'EchoDeck',
  getExecPath: () => '/Applications/Electron.app/Contents/MacOS/Electron',
  ...overrides
})

describe('checkScreenCaptureAvailability', () => {
  beforeEach(() => vi.clearAllMocks())

  it('accepts a usable source even when permission status says denied', async () => {
    const result = await checkScreenCaptureAvailability(undefined, dependencies({
      getPermissionStatus: () => 'denied',
      getSources: async () => [usableSource]
    }))
    expect(result).toMatchObject({ ok: true, permissionStatus: 'denied', sourceCount: 1, hasUsableThumbnail: true })
  })

  it('rejects granted status when no usable screen source exists', async () => {
    const result = await checkScreenCaptureAvailability(undefined, dependencies({
      getPermissionStatus: () => 'granted',
      getSources: async () => [emptySource]
    }))
    expect(result).toMatchObject({ ok: false, permissionStatus: 'granted', sourceCount: 1, hasUsableThumbnail: false })
  })

  it('turns a desktopCapturer failure into a permission error with diagnostics', async () => {
    const result = await checkScreenCaptureAvailability(undefined, dependencies({
      getPermissionStatus: () => 'unknown',
      getSources: async () => { throw new Error('capture unavailable') }
    }))
    expect(result).toMatchObject({
      ok: false,
      permissionStatus: 'unknown',
      sourceCount: 0,
      hasUsableThumbnail: false,
      appName: 'EchoDeck',
      execPathBaseName: 'Electron',
      error: 'capture unavailable'
    })
    expect(() => assertScreenCaptureAvailability(result)).toThrow(ScreenCapturePermissionError)
    try {
      assertScreenCaptureAvailability(result)
    } catch (error) {
      expect((error as ScreenCapturePermissionError).diagnostic).toEqual(result)
    }
  })

  it('mentions Electron and Terminal in the dev-mode guidance', () => {
    expect(SCREEN_PERMISSION_ERROR).toContain('Electron and/or Terminal')
    expect(SCREEN_PERMISSION_ERROR).toContain('fully quit and restart npm run dev')
  })

  it('selects the display nearest the cursor and falls back to primary', () => {
    const cursorDisplay = { id: 2, size: { width: 2560, height: 1440 } }
    const primaryDisplay = { id: 1, size: { width: 1440, height: 900 } }
    const selected = selectCaptureDisplay({
      getCursorScreenPoint: () => ({ x: 2200, y: 400 }),
      getDisplayNearestPoint: (point) => point.x > 1440 ? cursorDisplay : primaryDisplay,
      getPrimaryDisplay: () => primaryDisplay
    })
    expect(selected.id).toBe(2)

    const fallback = selectCaptureDisplay({
      getCursorScreenPoint: () => { throw new Error('cursor unavailable') },
      getDisplayNearestPoint: () => cursorDisplay,
      getPrimaryDisplay: () => primaryDisplay
    })
    expect(fallback.id).toBe(1)
  })
})
