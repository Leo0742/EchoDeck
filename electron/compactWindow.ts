export interface WindowBounds {
  x: number
  y: number
  width: number
  height: number
}

export interface CompactWindowTarget {
  getBounds: () => WindowBounds
  setBounds: (bounds: WindowBounds, animate?: boolean) => void
  setMinimumSize: (width: number, height: number) => void
  isMaximized?: () => boolean
  unmaximize?: () => void
  maximize?: () => void
}

interface CompactWindowOptions {
  compactWidth: number
  compactHeight: number
  compactMinWidth?: number
  compactMinHeight?: number
  fullMinWidth?: number
  fullMinHeight?: number
}

export class CompactWindowController {
  private previousBounds?: WindowBounds
  private wasMaximized = false
  private active = false

  constructor(private readonly options: CompactWindowOptions) {}

  set(target: CompactWindowTarget, active: boolean) {
    if (active === this.active) return

    if (active) {
      this.previousBounds = target.getBounds()
      this.wasMaximized = target.isMaximized?.() ?? false
      if (this.wasMaximized) target.unmaximize?.()
      target.setMinimumSize(this.options.compactMinWidth ?? 720, this.options.compactMinHeight ?? 420)
      target.setBounds({
        x: this.previousBounds.x,
        y: this.previousBounds.y,
        width: this.options.compactWidth,
        height: this.options.compactHeight
      }, true)
      this.active = true
      return
    }

    target.setMinimumSize(this.options.fullMinWidth ?? 1040, this.options.fullMinHeight ?? 680)
    if (this.previousBounds) target.setBounds(this.previousBounds, true)
    if (this.wasMaximized) target.maximize?.()
    this.previousBounds = undefined
    this.wasMaximized = false
    this.active = false
  }
}

export function handleCompactModeSet(controller: CompactWindowController, target: CompactWindowTarget | null, active: boolean) {
  if (!target) return { ok: false, error: 'Main window is unavailable' }
  try {
    controller.set(target, Boolean(active))
    return { ok: true }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}
