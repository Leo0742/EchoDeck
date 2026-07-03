import path from 'node:path'
import { app, desktopCapturer, screen, systemPreferences } from 'electron'
import type { ScreenCaptureDiagnostic } from '../src/types'
import { SCREEN_PERMISSION_ERROR } from './screenCaptureMessages'

export { SCREEN_PERMISSION_ERROR } from './screenCaptureMessages'

interface ThumbnailLike {
  isEmpty: () => boolean
}

interface ScreenSourceLike {
  thumbnail: ThumbnailLike
}

interface CaptureDisplay {
  id: number
  size: Electron.Size
}

export interface DisplaySelectionDependencies {
  getCursorScreenPoint: () => Electron.Point
  getDisplayNearestPoint: (point: Electron.Point) => CaptureDisplay
  getPrimaryDisplay: () => CaptureDisplay
}

export interface AvailabilityDependencies {
  getPermissionStatus: () => string
  getSources: (options: Electron.SourcesOptions) => Promise<ScreenSourceLike[]>
  getAppName: () => string
  getExecPath: () => string
}

const runtimeDependencies: AvailabilityDependencies = {
  getPermissionStatus: () => process.platform === 'darwin' ? systemPreferences.getMediaAccessStatus('screen') : 'granted',
  getSources: (options) => desktopCapturer.getSources(options),
  getAppName: () => app.getName(),
  getExecPath: () => process.execPath
}

const runtimeDisplayDependencies: DisplaySelectionDependencies = {
  getCursorScreenPoint: () => screen.getCursorScreenPoint(),
  getDisplayNearestPoint: (point) => screen.getDisplayNearestPoint(point),
  getPrimaryDisplay: () => screen.getPrimaryDisplay()
}

const readableError = (error: unknown) => error instanceof Error ? error.message : String(error)

async function inspectScreenCaptureAvailability(
  thumbnailSize: Electron.Size = { width: 1600, height: 900 },
  dependencies: AvailabilityDependencies = runtimeDependencies
) {
  const permissionStatus = dependencies.getPermissionStatus()
  const base = {
    permissionStatus,
    appName: dependencies.getAppName(),
    execPathBaseName: path.basename(dependencies.getExecPath())
  }

  try {
    const sources = await dependencies.getSources({ types: ['screen'], thumbnailSize, fetchWindowIcons: false })
    const hasUsableThumbnail = sources.some((source) => !source.thumbnail.isEmpty())
    return {
      diagnostic: {
        ok: sources.length > 0 && hasUsableThumbnail,
        ...base,
        sourceCount: sources.length,
        hasUsableThumbnail
      } satisfies ScreenCaptureDiagnostic,
      sources
    }
  } catch (error) {
    return {
      diagnostic: {
        ok: false,
        ...base,
        sourceCount: 0,
        hasUsableThumbnail: false,
        error: readableError(error)
      } satisfies ScreenCaptureDiagnostic,
      sources: [] as ScreenSourceLike[]
    }
  }
}

export async function checkScreenCaptureAvailability(
  thumbnailSize: Electron.Size = { width: 1600, height: 900 },
  dependencies: AvailabilityDependencies = runtimeDependencies
): Promise<ScreenCaptureDiagnostic> {
  return (await inspectScreenCaptureAvailability(thumbnailSize, dependencies)).diagnostic
}

export class VisualCaptureError extends Error {
  constructor(message: string, readonly kind: 'permission' | 'capture') {
    super(message)
  }
}

export class ScreenCapturePermissionError extends VisualCaptureError {
  constructor(readonly diagnostic: ScreenCaptureDiagnostic) {
    super(SCREEN_PERMISSION_ERROR, 'permission')
  }
}

export function assertScreenCaptureAvailability(diagnostic: ScreenCaptureDiagnostic) {
  if (!diagnostic.ok) throw new ScreenCapturePermissionError(diagnostic)
}

const asDataUrl = (mimeType: string, data: Buffer) => `data:${mimeType};base64,${data.toString('base64')}`

export function selectCaptureDisplay(dependencies: DisplaySelectionDependencies = runtimeDisplayDependencies) {
  try {
    const display = dependencies.getDisplayNearestPoint(dependencies.getCursorScreenPoint())
    if (display?.id !== undefined && display.size.width > 0 && display.size.height > 0) return display
  } catch {
    // Fall through to the primary display when cursor lookup is unavailable.
  }
  return dependencies.getPrimaryDisplay()
}

export async function captureScreenAtCursor(maxWidth: number, jpegQuality: number) {
  const targetDisplay = selectCaptureDisplay()
  const primaryDisplay = screen.getPrimaryDisplay()
  const aspectRatio = targetDisplay.size.width / Math.max(1, targetDisplay.size.height)
  const thumbnailSize = { width: maxWidth, height: Math.max(1, Math.round(maxWidth / aspectRatio)) }
  const { diagnostic, sources } = await inspectScreenCaptureAvailability(thumbnailSize)
  assertScreenCaptureAvailability(diagnostic)

  const usableSources = sources.filter((source) => !source.thumbnail.isEmpty()) as Electron.DesktopCapturerSource[]
  const source = usableSources.find((candidate) => candidate.display_id === String(targetDisplay.id))
    ?? usableSources.find((candidate) => candidate.display_id === String(primaryDisplay.id))
    ?? usableSources[0]
  if (!source) throw new ScreenCapturePermissionError(diagnostic)

  try {
    const sourceSize = source.thumbnail.getSize()
    const image = sourceSize.width > maxWidth
      ? source.thumbnail.resize({ width: maxWidth, quality: 'good' })
      : source.thumbnail
    const quality = Math.round(jpegQuality * 100)
    const preview = image.resize({ width: Math.min(320, image.getSize().width), quality: 'good' })

    return {
      imageDataUrl: asDataUrl('image/jpeg', image.toJPEG(quality)),
      previewDataUrl: asDataUrl('image/jpeg', preview.toJPEG(Math.min(quality, 72))),
      width: image.getSize().width,
      height: image.getSize().height,
      capturedAt: Date.now()
    }
  } catch (error) {
    throw new VisualCaptureError(readableError(error), 'capture')
  }
}

export const capturePrimaryScreen = captureScreenAtCursor
