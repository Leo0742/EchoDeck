import type { VisualShortcutDiagnostic } from '../src/types'
import { registerVisualShortcut, type GlobalShortcutAdapter, type VisualShortcutRegistration } from './visualShortcut'

export const COMPACT_SHORTCUT_CHANNEL = 'compact-mode:shortcut'

export function sendCompactModeShortcut(target?: { send: (channel: string) => void }) {
  target?.send(COMPACT_SHORTCUT_CHANNEL)
}

export function registerCompactShortcut(
  adapter: GlobalShortcutAdapter,
  configuredShortcut: string,
  fallbackShortcut: string,
  onTriggered: () => void
): VisualShortcutRegistration {
  return registerVisualShortcut(adapter, configuredShortcut, fallbackShortcut, onTriggered)
}

export function compactShortcutLog(diagnostic: VisualShortcutDiagnostic) {
  return {
    registeredShortcut: diagnostic.registeredShortcut || 'unavailable',
    fallbackUsed: diagnostic.fallbackUsed,
    ...(diagnostic.registrationError ? { registrationError: diagnostic.registrationError } : {})
  }
}
