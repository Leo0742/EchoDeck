import { MessagesSquare } from 'lucide-react'
import type { TextContextSafeConfig, TextContextSnapshot } from '../types'

interface TextContextPanelProps {
  config: TextContextSafeConfig
  snapshot: TextContextSnapshot
  showDetails?: boolean
}

export function TextContextPanel({ config, snapshot, showDetails = true }: TextContextPanelProps) {
  const topic = snapshot.session?.topicTitle || 'Current topic'
  const usingContext = config.enabled && Boolean(snapshot.session)
  return (
    <section className="text-context-panel" aria-label="Text topic context">
      <div className="text-context-summary">
        <MessagesSquare size={13} />
        <strong>Text context: {config.enabled ? 'ON' : 'OFF'}</strong>
        <span>Mode: {config.mode}</span>
        <span>Topic: {topic}</span>
        <span>Turns: {snapshot.turnCount} / {config.maxTurns}</span>
        <span>Chars: {snapshot.charCount} / {config.maxChars}</span>
        {usingContext ? <em>Using current topic context</em> : null}
      </div>
      {config.debugEnabled && showDetails ? (
        <details className="text-context-debug">
          <summary>Show text context</summary>
          <p>Safe compact context sent to normal text models. No API keys or raw payload.</p>
          <pre>{snapshot.compactContext || 'No text context yet.'}</pre>
        </details>
      ) : null}
    </section>
  )
}
