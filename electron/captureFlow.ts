export interface CaptureWindow {
  isVisible: () => boolean
  isFocused: () => boolean
  isDestroyed: () => boolean
  hide: () => void
  show: () => void
}

interface CaptureFlowOptions<T> {
  window: CaptureWindow
  hideBeforeCapture: boolean
  hideDelayMs: number
  capture: () => Promise<T>
  wait?: (milliseconds: number) => Promise<void>
}

const waitFor = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds))

export async function captureWithWindowHidden<T>(options: CaptureFlowOptions<T>) {
  const shouldHide = options.hideBeforeCapture && options.window.isVisible() && options.window.isFocused()
  if (!shouldHide) return options.capture()

  options.window.hide()
  try {
    await (options.wait ?? waitFor)(options.hideDelayMs)
    return await options.capture()
  } finally {
    if (!options.window.isDestroyed()) options.window.show()
  }
}
