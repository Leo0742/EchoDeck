import { Bot, CircleStop, Copy, Eye, EyeOff, FilePlus2, Gauge, Menu, Mic, Minimize2, ScanSearch, Settings2, Sparkles, Trash2 } from 'lucide-react'
import type { AppStatus, TextContextSafeConfig, VisualSafeConfig, VisualShortcutDiagnostic } from '../types'
import { formatShortcutBadge, formatVisualShortcut } from '../visualShortcut'

interface ToolbarProps {
  status: AppStatus
  statusMessage?: string
  onStart: () => void
  onStop: () => void
  onCopy: () => void
  onClear: () => void
  onAskRecent: () => void
  onAskScreen: () => void
  askScreenDisabled?: boolean
  autoAnswerEnabled: boolean
  onToggleAutoAnswer: () => void
  benchmarkMode: boolean
  benchmarkDisabled: boolean
  onToggleBenchmark: () => void
  windowSeconds: number
  hotkey: string
  visualShortcut: VisualSafeConfig
  textContext?: TextContextSafeConfig
  onNewTopic?: () => void
  onOpenSettings?: () => void
  onVoiceVisualFollowUp?: () => void
  voiceVisualFollowUpAvailable?: boolean
  voiceVisualFollowUpDisabled?: boolean
  showBenchmarkButton?: boolean
  onToggleContextDetails?: () => void
  onResetLayout?: () => void
  stealthActive?: boolean
  onToggleStealth?: () => void
  stealthShortcut?: string
  onToggleCompact?: () => void
  compactActive?: boolean
  compactShortcut?: string
  compactShortcutDiagnostic?: VisualShortcutDiagnostic
  showCompactButton?: boolean
}

const labels: Record<AppStatus, string> = {
  idle: 'Idle', listening: 'Listening', reconnecting: 'Reconnecting', error: 'Error'
}

export function Toolbar(props: ToolbarProps) {
  const shortcutDiagnostic = props.visualShortcut.shortcutDiagnostic
  const shortcutUnavailable = shortcutDiagnostic?.registeredShortcut === ''
  const activeShortcut = shortcutDiagnostic?.registeredShortcut || props.visualShortcut.shortcut
  const compactShortcut = props.compactShortcutDiagnostic?.registeredShortcut || props.compactShortcut || 'CommandOrControl+Shift+C'
  const compactShortcutWarning = props.compactShortcutDiagnostic?.fallbackUsed
    ? `Primary Compact shortcut unavailable; using ${formatShortcutBadge(compactShortcut)}.`
    : props.compactShortcutDiagnostic?.registeredShortcut === ''
      ? 'Global Compact shortcut unavailable.'
      : ''
  return (
    <header className="toolbar">
      <div className="toolbar-actions">
        <button className="button button-primary" onClick={props.onStart} disabled={props.status === 'listening'}>
          <Mic size={15} /> Start
        </button>
        <button className="button" onClick={props.onStop} disabled={props.status === 'idle'}>
          <CircleStop size={15} /> Stop
        </button>
        <button className="button button-accent" onClick={props.onAskRecent}>
          <Sparkles size={15} /> Ask last {props.windowSeconds}s <kbd>{props.hotkey}</kbd>
        </button>
        <button className="button button-visual" onClick={props.onAskScreen} disabled={props.askScreenDisabled} title="Capture the display under the cursor once and ask the visual model">
          <ScanSearch size={15} /> Ask Screen <kbd>{formatVisualShortcut(activeShortcut)}</kbd>
        </button>
        {shortcutUnavailable ? <span className="shortcut-warning" title={shortcutDiagnostic.registrationError}>Global Ask Screen shortcut unavailable</span> : null}
        {props.onOpenSettings ? <button className="button toolbar-settings" onClick={props.onOpenSettings}><Settings2 size={15} /> Settings</button> : null}
        <details className="more-menu">
          <summary className="button" aria-label="More actions"><Menu size={15} /> More</summary>
          <div className="more-menu-popover" role="menu" aria-label="Secondary actions">
            {props.textContext ? <button role="menuitem" onClick={props.onNewTopic} title="Clear only the normal text answer context"><FilePlus2 size={14} /> New topic <kbd>{formatVisualShortcut(props.textContext.newTopicShortcutDiagnostic?.registeredShortcut || props.textContext.newTopicShortcut)}</kbd></button> : null}
            <button role="menuitem" className={props.autoAnswerEnabled ? 'button-live' : undefined} onClick={props.onToggleAutoAnswer} title="Automatically answers detected interview questions."><Bot size={14} /> Auto {props.autoAnswerEnabled ? 'ON' : 'OFF'}</button>
            {props.voiceVisualFollowUpAvailable ? <button role="menuitem" className="button-visual" onClick={props.onVoiceVisualFollowUp} disabled={props.voiceVisualFollowUpDisabled} title={props.voiceVisualFollowUpDisabled ? 'Capture a screen first, then ask voice follow-ups about it.' : 'Reuse the current screenshot and ask using recent speech.'}><Mic size={14} /> Ask visual from speech</button> : null}
            {props.onToggleCompact ? <button role="menuitem" onClick={props.onToggleCompact}><Minimize2 size={14} /> Compact {props.compactActive ? 'ON' : 'OFF'} <kbd>{formatShortcutBadge(compactShortcut)}</kbd></button> : null}
            {compactShortcutWarning ? <span className="menu-warning" title={props.compactShortcutDiagnostic?.registrationError}>{compactShortcutWarning}</span> : null}
            {props.onToggleStealth ? <button role="menuitem" onClick={props.onToggleStealth} title={props.stealthActive ? 'Stealth ON - window is hidden from screen capture.' : 'Stealth OFF - window is visible to screen capture.'}>{props.stealthActive ? <EyeOff size={14} /> : <Eye size={14} />} Stealth {props.stealthActive ? 'ON' : 'OFF'} <kbd>{formatVisualShortcut(props.stealthShortcut ?? 'CommandOrControl+Shift+D')}</kbd></button> : null}
            <button role="menuitem" onClick={props.onCopy}><Copy size={14} /> Copy transcript</button>
            <button role="menuitem" onClick={props.onClear}><Trash2 size={14} /> Clear transcript</button>
            <button role="menuitem" onClick={props.onToggleBenchmark} disabled={props.benchmarkDisabled}><Gauge size={14} /> Benchmark {props.benchmarkMode ? 'ON' : 'OFF'}</button>
            {props.onResetLayout ? <button role="menuitem" onClick={props.onResetLayout}>Reset layout</button> : null}
            {props.onToggleContextDetails ? <button role="menuitem" onClick={props.onToggleContextDetails}>Context details</button> : null}
          </div>
        </details>
      </div>
      <div className={`app-status status-${props.status}`} title={props.statusMessage}>
        <span className="status-dot" />
        <span>{labels[props.status]}</span>
        {props.statusMessage ? <span className="status-detail">{props.statusMessage}</span> : null}
      </div>
    </header>
  )
}
