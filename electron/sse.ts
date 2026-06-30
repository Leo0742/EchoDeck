export interface SseMessage {
  event?: string
  data: string
}

export function parseSseBlock(block: string): SseMessage | null {
  let event: string | undefined
  const data: string[] = []

  for (const rawLine of block.split(/\r?\n/)) {
    if (!rawLine || rawLine.startsWith(':')) continue
    const separator = rawLine.indexOf(':')
    const field = separator === -1 ? rawLine : rawLine.slice(0, separator)
    let value = separator === -1 ? '' : rawLine.slice(separator + 1)
    if (value.startsWith(' ')) value = value.slice(1)
    if (field === 'event') event = value
    if (field === 'data') data.push(value)
  }

  if (!data.length) return null
  return { event, data: data.join('\n') }
}

export async function consumeSse(
  body: ReadableStream<Uint8Array>,
  onMessage: (message: SseMessage) => void
) {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  const flushBlocks = (final = false) => {
    const parts = buffer.split(/\r?\n\r?\n/)
    buffer = final ? '' : (parts.pop() ?? '')
    for (const part of parts) {
      const message = parseSseBlock(part)
      if (message) onMessage(message)
    }
    if (final && buffer.trim()) {
      const message = parseSseBlock(buffer)
      if (message) onMessage(message)
    }
  }

  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    flushBlocks()
  }
  buffer += decoder.decode()
  flushBlocks(true)
}
