import { CircleStop, Copy, Mic, Sparkles, Trash2 } from 'lucide-react'
import type { AppStatus } from '../types'

interface ToolbarProps {
  status: AppStatus
  statusMessage?: string
  onStart: () => void
  onStop: () => void
  onCopy: () => void
  onClear: () => void
  onAskRecent: () => void
  windowSeconds: number
  hotkey: string
}

const labels: Record<AppStatus, string> = {
  idle: 'Idle', listening: 'Listening', reconnecting: 'Reconnecting', error: 'Error'
}

export function Toolbar(props: ToolbarProps) {
  return (
    <header className="toolbar">
      <div className="toolbar-actions">
        <button className="button button-primary" onClick={props.onStart} disabled={props.status === 'listening'}>
          <Mic size={15} /> Start
        </button>
        <button className="button" onClick={props.onStop} disabled={props.status === 'idle'}>
          <CircleStop size={15} /> Stop
        </button>
        <span className="toolbar-separator" />
        <button className="button" onClick={props.onCopy}><Copy size={15} /> Copy</button>
        <button className="button" onClick={props.onClear}><Trash2 size={15} /> Clear</button>
        <button className="button button-accent" onClick={props.onAskRecent}>
          <Sparkles size={15} /> Ask last {props.windowSeconds}s <kbd>{props.hotkey}</kbd>
        </button>
      </div>
      <div className={`app-status status-${props.status}`} title={props.statusMessage}>
        <span className="status-dot" />
        <span>{labels[props.status]}</span>
        {props.statusMessage ? <span className="status-detail">{props.statusMessage}</span> : null}
      </div>
    </header>
  )
}
