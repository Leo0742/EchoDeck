import { randomUUID } from 'node:crypto'
import type { VisualAskSource, VisualConversationTurn, VisualSessionView } from '../src/types'

export interface VisualSession {
  id: string
  createdAt: string
  imageDataUrl: string
  previewDataUrl: string
  initialDetectedQuestion: string
  initialRecentContext: string
  initialManualQuestion: string
  source: VisualAskSource
  turns: VisualConversationTurn[]
}

interface NewVisualSession {
  imageDataUrl: string
  previewDataUrl: string
  initialDetectedQuestion: string
  initialRecentContext: string
  initialManualQuestion: string
  source: VisualAskSource
  initialUserText: string
}

interface VisualSessionStoreDependencies {
  createId: () => string
  now: () => Date
}

const defaultDependencies: VisualSessionStoreDependencies = {
  createId: () => randomUUID(),
  now: () => new Date()
}

export class VisualSessionStore {
  private current?: VisualSession

  constructor(private readonly dependencies: VisualSessionStoreDependencies = defaultDependencies) {}

  create(input: NewVisualSession) {
    const timestamp = this.dependencies.now().toISOString()
    this.current = {
      id: this.dependencies.createId(),
      createdAt: timestamp,
      imageDataUrl: input.imageDataUrl,
      previewDataUrl: input.previewDataUrl,
      initialDetectedQuestion: input.initialDetectedQuestion,
      initialRecentContext: input.initialRecentContext,
      initialManualQuestion: input.initialManualQuestion,
      source: input.source,
      turns: [{ id: this.dependencies.createId(), role: 'user', text: input.initialUserText, timestamp, source: 'initial' }]
    }
    return this.current
  }

  get() {
    return this.current
  }

  clear() {
    this.current = undefined
  }

  append(role: VisualConversationTurn['role'], text = '', source?: VisualConversationTurn['source']) {
    if (!this.current) return undefined
    const turn: VisualConversationTurn = {
      id: this.dependencies.createId(),
      role,
      text,
      timestamp: this.dependencies.now().toISOString(),
      ...(source ? { source } : {})
    }
    this.current.turns.push(turn)
    return turn
  }

  appendText(turnId: string, chunk: string) {
    const turn = this.current?.turns.find((candidate) => candidate.id === turnId)
    if (turn) turn.text += chunk
    return turn
  }

  view(): VisualSessionView | undefined {
    if (!this.current) return undefined
    return {
      id: this.current.id,
      createdAt: this.current.createdAt,
      hasScreenshot: Boolean(this.current.imageDataUrl),
      turns: this.current.turns.map((turn) => ({ ...turn }))
    }
  }
}

export function limitVisualHistory(turns: VisualConversationTurn[], maxTurns: number, maxChars: number) {
  const candidates = turns.filter((turn) => turn.text.trim()).slice(-Math.max(0, maxTurns))
  const selected: VisualConversationTurn[] = []
  let remaining = Math.max(0, maxChars)

  for (let index = candidates.length - 1; index >= 0 && remaining > 0; index -= 1) {
    const turn = candidates[index]
    const text = turn.text.trim().slice(0, remaining)
    if (!text) continue
    selected.unshift({ ...turn, text })
    remaining -= text.length
  }
  return selected
}

export function formatVisualHistory(turns: VisualConversationTurn[]) {
  return turns.map((turn) => `${turn.role === 'user' ? 'User' : 'Assistant'}: ${turn.text}`).join('\n\n')
}
