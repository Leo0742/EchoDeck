import type { VisualShortcutDiagnostic } from '../src/types'
import { VISUAL_SHORTCUT_CHANNEL } from '../src/visualIpc'

export interface GlobalShortcutAdapter {
  register: (accelerator: string, callback: () => void) => boolean
  unregister: (accelerator: string) => void
}

export interface VisualShortcutRegistration {
  diagnostic: VisualShortcutDiagnostic
  dispose: () => void
}

export function sendVisualAskScreenShortcut(target?: { send: (channel: string) => void }) {
  target?.send(VISUAL_SHORTCUT_CHANNEL)
}

export function sendVisualVoiceFollowUpShortcut(target?: { send: (channel: string) => void }) {
  target?.send('visual:voice-follow-up-shortcut')
}

export function registerVisualVoiceFollowUpShortcut(
  adapter: GlobalShortcutAdapter,
  configuredShortcut: string,
  onTriggered: () => void
): VisualShortcutRegistration {
  let registeredShortcut = ''
  let registrationError: string | undefined
  if (!configuredShortcut) {
    registrationError = 'Voice visual follow-up shortcut is empty'
  } else {
    try {
      if (adapter.register(configuredShortcut, onTriggered)) registeredShortcut = configuredShortcut
      else registrationError = `Voice visual follow-up shortcut ${configuredShortcut} is unavailable`
    } catch (error) {
      registrationError = `Voice visual follow-up shortcut ${configuredShortcut} failed: ${error instanceof Error ? error.message : String(error)}`
    }
  }

  let disposed = false
  return {
    diagnostic: {
      configuredShortcut,
      registeredShortcut,
      fallbackUsed: false,
      ...(registrationError ? { registrationError } : {})
    },
    dispose: () => {
      if (disposed || !registeredShortcut) return
      disposed = true
      adapter.unregister(registeredShortcut)
    }
  }
}

export function registerVisualShortcut(
  adapter: GlobalShortcutAdapter,
  configuredShortcut: string,
  fallbackShortcut: string,
  onTriggered: () => void
): VisualShortcutRegistration {
  const failures: string[] = []

  const tryRegister = (accelerator: string, label: string) => {
    if (!accelerator) {
      failures.push(`${label} shortcut is empty`)
      return false
    }
    try {
      if (adapter.register(accelerator, onTriggered)) return true
      failures.push(`${label} shortcut ${accelerator} is unavailable`)
    } catch (error) {
      failures.push(`${label} shortcut ${accelerator} failed: ${error instanceof Error ? error.message : String(error)}`)
    }
    return false
  }

  let registeredShortcut = ''
  let fallbackUsed = false
  if (tryRegister(configuredShortcut, 'Primary')) {
    registeredShortcut = configuredShortcut
  } else if (fallbackShortcut !== configuredShortcut && tryRegister(fallbackShortcut, 'Fallback')) {
    registeredShortcut = fallbackShortcut
    fallbackUsed = true
  }

  let disposed = false
  return {
    diagnostic: {
      configuredShortcut,
      registeredShortcut,
      fallbackUsed,
      ...(failures.length ? { registrationError: failures.join('; ') } : {})
    },
    dispose: () => {
      if (disposed || !registeredShortcut) return
      disposed = true
      adapter.unregister(registeredShortcut)
    }
  }
}
