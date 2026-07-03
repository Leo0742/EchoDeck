interface HotkeyEventLike {
  code?: string
  key?: string
  metaKey?: boolean
  ctrlKey?: boolean
  altKey?: boolean
  repeat?: boolean
  target?: EventTarget | null
}

function isEditableTarget(target: EventTarget | null | undefined) {
  const duckTarget = target as { matches?: (selector: string) => boolean } | null | undefined
  if (typeof duckTarget?.matches === 'function') {
    return duckTarget.matches('input, textarea, [contenteditable="true"]')
  }
  if (typeof HTMLElement === 'undefined') return false
  if (!(target instanceof HTMLElement)) return false
  return target.matches('input, textarea, [contenteditable="true"]')
}

export function shouldHandleAnswerHotkey(event: HotkeyEventLike, hotkey = 'H') {
  if (isEditableTarget(event.target)) return false
  if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return false
  const normalizedHotkey = hotkey.slice(0, 1).toUpperCase()
  return event.code === `Key${normalizedHotkey}` || event.key?.toUpperCase() === normalizedHotkey
}
