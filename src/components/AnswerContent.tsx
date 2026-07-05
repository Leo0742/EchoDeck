import type { ReactNode } from 'react'

interface AnswerContentProps {
  text: string
}

function renderInlineCode(text: string, keyPrefix: string) {
  return text.split(/(`[^`\n]+`)/u).map((part, index) => (
    part.startsWith('`') && part.endsWith('`')
      ? <code key={`${keyPrefix}-code-${index}`} className="answer-inline-code">{part.slice(1, -1)}</code>
      : part
  ))
}

function renderText(text: string, keyPrefix: string): ReactNode[] {
  return text
    .split(/\n{2,}/u)
    .filter((paragraph) => paragraph.length > 0)
    .map((paragraph, index) => (
      <p key={`${keyPrefix}-paragraph-${index}`}>{renderInlineCode(paragraph, `${keyPrefix}-${index}`)}</p>
    ))
}

export function AnswerContent({ text }: AnswerContentProps) {
  const nodes: ReactNode[] = []
  const fence = /```([^`\n]*)\n([\s\S]*?)```/gu
  let cursor = 0
  let match: RegExpExecArray | null
  let index = 0

  while ((match = fence.exec(text)) !== null) {
    nodes.push(...renderText(text.slice(cursor, match.index), `before-${index}`))
    const language = match[1].trim()
    nodes.push(
      <figure className="answer-code-block" key={`code-${index}`}>
        {language ? <figcaption>{language}</figcaption> : null}
        <pre><code>{match[2].replace(/\n$/u, '')}</code></pre>
      </figure>
    )
    cursor = match.index + match[0].length
    index += 1
  }

  nodes.push(...renderText(text.slice(cursor), 'after'))
  return <div className="answer-content">{nodes}</div>
}
