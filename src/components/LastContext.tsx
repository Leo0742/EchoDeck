import type { SentContext } from '../types'

interface LastContextProps {
  context: SentContext | null
}

export function LastContext({ context }: LastContextProps) {
  if (!context) return null
  const sentAt = new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).format(context.sentAt)

  return (
    <details className="last-context">
      <summary>
        <span>Last sent question/context</span>
        <span>{context.source} · {sentAt} · {(context.questionText ?? context.text).length} chars</span>
      </summary>
      <pre>{`Detected question:
"""
${context.questionText ?? context.text}
"""

Recent context:
"""
${context.recentContext ?? ''}
"""

Source:
${context.source}

Raw STT snippet used for extraction:
"""
${context.rawSttSnippet ?? ''}
"""

Answer the detected question directly.`}</pre>
    </details>
  )
}
