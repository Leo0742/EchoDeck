import type { VisualShortcutDiagnostic } from '../src/types'
import type { GlobalShortcutAdapter, VisualShortcutRegistration } from './visualShortcut'

export function registerTextNewTopicShortcut(
  adapter: GlobalShortcutAdapter,
  configuredShortcut: string,
  onTriggered: () => void
): VisualShortcutRegistration {
  let registeredShortcut = ''
  let registrationError: string | undefined
  try {
    if (!configuredShortcut) registrationError = 'New topic shortcut is empty'
    else if (adapter.register(configuredShortcut, onTriggered)) registeredShortcut = configuredShortcut
    else registrationError = `New topic shortcut ${configuredShortcut} is unavailable`
  } catch (error) {
    registrationError = `New topic shortcut ${configuredShortcut} failed: ${error instanceof Error ? error.message : String(error)}`
  }

  const diagnostic: VisualShortcutDiagnostic = {
    configuredShortcut,
    registeredShortcut,
    fallbackUsed: false,
    ...(registrationError ? { registrationError } : {})
  }
  let disposed = false
  return {
    diagnostic,
    dispose: () => {
      if (disposed || !registeredShortcut) return
      disposed = true
      adapter.unregister(registeredShortcut)
    }
  }
}
