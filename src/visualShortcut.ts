import type { EchoDeckApi } from './types'

export function formatVisualShortcut(accelerator: string) {
  const isMac = typeof navigator !== 'undefined' ? navigator.platform.includes('Mac') : process.platform === 'darwin'
  const symbols: Record<string, string> = {
    commandorcontrol: isMac ? '⌘' : 'Ctrl+',
    command: '⌘',
    cmd: '⌘',
    control: 'Ctrl+',
    ctrl: 'Ctrl+',
    shift: '⇧',
    option: '⌥',
    alt: '⌥'
  }
  return accelerator.split('+').map((part) => symbols[part.toLowerCase()] ?? part.toUpperCase()).join('')
}

export function matchesVisualShortcut(event: KeyboardEvent, accelerator: string) {
  const parts = accelerator.toLowerCase().split('+')
  const key = parts.at(-1)
  const commandOrControl = parts.includes('commandorcontrol')
  const command = parts.includes('command') || parts.includes('cmd')
  const control = parts.includes('control') || parts.includes('ctrl')
  const option = parts.includes('option') || parts.includes('alt')
  return !event.repeat
    && event.key.toLowerCase() === key
    && (!commandOrControl || event.metaKey || event.ctrlKey)
    && (!command || event.metaKey)
    && (!control || event.ctrlKey)
    && (parts.includes('shift') === event.shiftKey)
    && (option === event.altKey)
}

export function subscribeToVisualAskScreenShortcut(api: EchoDeckApi, askScreen: () => void) {
  return api.onVisualAskScreenShortcut(askScreen)
}

export function subscribeToVisualVoiceFollowUpShortcut(api: EchoDeckApi, askFromSpeech: () => void) {
  return api.onVisualVoiceFollowUpShortcut(askFromSpeech)
}
