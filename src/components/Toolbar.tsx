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
        {props.textContext ? (
          <button className="button button-topic" onClick={props.onNewTopic} title="Clear only the normal text answer context">
            <FilePlus2 size={15} /> New topic <kbd>{formatVisualShortcut(props.textContext.newTopicShortcutDiagnostic?.registeredShortcut || props.textContext.newTopicShortcut)}</kbd>
          </button>
        ) : null}
        <button className="button button-accent" onClick={props.onAskRecent}>
          <Sparkles size={15} /> Ask last {props.windowSeconds}s <kbd>{props.hotkey}</kbd>
        </button>
        <button className="button button-visual" onClick={props.onAskScreen} disabled={props.askScreenDisabled} title="Capture the display under the cursor once and ask the visual model">
          <ScanSearch size={15} /> Ask Screen <kbd>{formatVisualShortcut(activeShortcut)}</kbd>
        </button>
        {shortcutUnavailable ? <span className="shortcut-warning" title={shortcutDiagnostic.registrationError}>Global Ask Screen shortcut unavailable</span> : null}
        {props.voiceVisualFollowUpAvailable ? <button className="button button-visual" onClick={props.onVoiceVisualFollowUp} disabled={props.voiceVisualFollowUpDisabled} title={props.voiceVisualFollowUpDisabled ? 'Capture a screen first, then ask voice follow-ups about it.' : 'Reuse the current screenshot and ask using recent speech.'}><Mic size={15} /> Ask visual from speech</button> : null}
        <button className={`button ${props.autoAnswerEnabled ? 'button-live' : ''}`} onClick={props.onToggleAutoAnswer} title="Automatically answers detected interview questions.">
          <Bot size={15} /> Auto {props.autoAnswerEnabled ? 'ON' : 'OFF'}
        </button>
        {props.showCompactButton !== false && props.onToggleCompact ? <button className={`button button-compact${props.compactActive ? ' active' : ''}`} onClick={props.onToggleCompact} title="Switch between the full and compact answer workspaces">
          <Minimize2 size={15} /> {props.compactActive ? 'Compact ON' : 'Compact OFF'} <kbd>{formatShortcutBadge(compactShortcut)}</kbd>
        </button> : null}
        {compactShortcutWarning ? <span className="shortcut-warning compact-shortcut-warning" title={props.compactShortcutDiagnostic?.registrationError}>{compactShortcutWarning}</span> : null}
        {props.showBenchmarkButton ? <button
          className={`button ${props.benchmarkMode ? 'button-benchmark' : ''}`}
          onClick={props.onToggleBenchmark}
          disabled={props.benchmarkDisabled}
          title="Run all six configured model slots on the next question"
        >
          <Gauge size={15} /> Benchmark {props.benchmarkMode ? 'ON' : 'OFF'}
        </button> : null}
        {props.onToggleStealth ? (
          <button
            className={`button ${props.stealthActive ? 'button-stealth' : ''}`}
            onClick={props.onToggleStealth}
            title={props.stealthActive ? 'Stealth ON - window is hidden from screen capture.' : 'Stealth OFF - window is visible to screen capture.'}
          >
            {props.stealthActive ? <EyeOff size={15} /> : <Eye size={15} />}
            Stealth {props.stealthActive ? 'ON' : 'OFF'} <kbd>{formatVisualShortcut(props.stealthShortcut ?? 'CommandOrControl+Shift+D')}</kbd>
          </button>
        ) : null}
        {props.onOpenSettings ? <button className="button toolbar-settings" onClick={props.onOpenSettings}><Settings2 size={15} /> Settings</button> : null}
        <details className="more-menu">
          <summary className="button"><Menu size={15} /> More</summary>
          <div className="more-menu-popover">
            {props.onToggleCompact ? <button onClick={props.onToggleCompact}><Minimize2 size={14} /> {props.compactActive ? 'Full View' : 'Compact OFF'} <kbd>{formatShortcutBadge(compactShortcut)}</kbd></button> : null}
            <button onClick={props.onCopy}><Copy size={14} /> Copy transcript</button>
            <button onClick={props.onClear}><Trash2 size={14} /> Clear transcript</button>
            <button onClick={props.onToggleBenchmark} disabled={props.benchmarkDisabled}><Gauge size={14} /> Benchmark {props.benchmarkMode ? 'ON' : 'OFF'}</button>
            {props.onResetLayout ? <button onClick={props.onResetLayout}>Reset layout</button> : null}
            {props.onToggleContextDetails ? <button onClick={props.onToggleContextDetails}>Context details</button> : null}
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
