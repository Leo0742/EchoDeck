import { randomUUID } from 'node:crypto'
import type { TextContextSnapshot, TextSessionTurn, TextSessionView } from '../src/types'

export interface TextAnswerCandidate {
  modelId: string
  modelLabel: string
  text: string
  successful: boolean
}

interface TextSessionDependencies {
  createId: () => string
  now: () => Date
}

interface AddQuestionResult {
  questionTurnId: string
  added: boolean
}

const defaultDependencies: TextSessionDependencies = {
  createId: () => randomUUID(),
  now: () => new Date()
}

const ANSWER_PRIORITY = ['yandex-pro', 'yandex-lite', 'polza-qwen3-max']

export function normalizeSessionQuestion(value: string) {
  return value.toLowerCase().replace(/[\p{P}\p{S}]+/gu, ' ').replace(/\s+/g, ' ').trim()
}

export function selectPreferredSessionAnswer(candidates: TextAnswerCandidate[]) {
  const usable = candidates.filter((candidate) => candidate.successful && candidate.text.trim())
  for (const modelId of ANSWER_PRIORITY) {
    const match = usable.find((candidate) => candidate.modelId === modelId)
    if (match) return { ...match, text: match.text.trim() }
  }
  return undefined
}

const turnPrefix = (turn: TextSessionTurn) => turn.role === 'user'
  ? 'User: '
  : `Assistant${turn.modelLabel ? ` (${turn.modelLabel})` : ''}: `

export function limitTextSessionTurns(turns: TextSessionTurn[], maxTurns: number, maxChars: number) {
  const candidates = turns.filter((turn) => turn.text.trim()).slice(-Math.max(0, maxTurns))
  const selected: TextSessionTurn[] = []
  let remaining = Math.max(0, maxChars)
  for (let index = candidates.length - 1; index >= 0 && remaining > 0; index -= 1) {
    const turn = candidates[index]
    const prefix = turnPrefix(turn)
    if (remaining <= prefix.length) break
    const text = turn.text.trim().slice(0, remaining - prefix.length)
    if (!text) continue
    selected.unshift({ ...turn, text })
    remaining -= prefix.length + text.length + (selected.length > 1 ? 2 : 0)
  }
  return selected
}

export function formatTextSessionContext(topicTitle: string | undefined, turns: TextSessionTurn[], maxChars: number) {
  const heading = topicTitle ? `Topic: ${topicTitle}\n\n` : ''
  const body = turns.map((turn) => `${turnPrefix(turn)}${turn.text}`).join('\n\n')
  return `${heading}${body}`.slice(0, Math.max(0, maxChars)).trim()
}

export class TextSessionStore {
  private current?: TextSessionView
  private answeredQuestionIds = new Set<string>()

  constructor(
    private readonly dependencies: TextSessionDependencies = defaultDependencies,
    private readonly dedupeWindowMs = 6000
  ) {}

  get() {
    return this.current
  }

  clear() {
    this.current = undefined
    this.answeredQuestionIds.clear()
  }

  addQuestion(question: string): AddQuestionResult {
    const text = question.trim().slice(0, 1000)
    const now = this.dependencies.now()
    const timestamp = now.toISOString()
    if (!this.current) {
      this.current = {
        id: this.dependencies.createId(),
        createdAt: timestamp,
        updatedAt: timestamp,
        topicTitle: text.slice(0, 80),
        turns: []
      }
    }

    const normalized = normalizeSessionQuestion(text)
    const duplicate = [...this.current.turns].reverse().find((turn) => {
      if (turn.role !== 'user' || normalizeSessionQuestion(turn.text) !== normalized) return false
      return now.getTime() - Date.parse(turn.timestamp) <= this.dedupeWindowMs
    })
    if (duplicate) return { questionTurnId: duplicate.id, added: false }

    const turn: TextSessionTurn = { id: this.dependencies.createId(), role: 'user', text, timestamp }
    this.current.turns.push(turn)
    this.current.updatedAt = timestamp
    return { questionTurnId: turn.id, added: true }
  }

  storeAnswer(questionTurnId: string, candidate: TextAnswerCandidate | undefined) {
    if (!this.current || !candidate?.successful || !candidate.text.trim() || this.answeredQuestionIds.has(questionTurnId)) return false
    const questionIndex = this.current.turns.findIndex((turn) => turn.id === questionTurnId && turn.role === 'user')
    if (questionIndex < 0) return false
    const nextUserIndex = this.current.turns.findIndex((turn, index) => index > questionIndex && turn.role === 'user')
    const answerAlreadyStored = this.current.turns.some((turn, index) => (
      turn.role === 'assistant'
      && index > questionIndex
      && (nextUserIndex < 0 || index < nextUserIndex)
    ))
    if (answerAlreadyStored) {
      this.answeredQuestionIds.add(questionTurnId)
      return false
    }

    const timestamp = this.dependencies.now().toISOString()
    this.current.turns.push({
      id: this.dependencies.createId(),
      role: 'assistant',
      text: candidate.text.trim().slice(0, 2000),
      modelLabel: candidate.modelLabel,
      timestamp
    })
    this.current.updatedAt = timestamp
    this.answeredQuestionIds.add(questionTurnId)
    return true
  }

  snapshot(enabled: boolean, maxTurns: number, maxChars: number): TextContextSnapshot {
    if (!enabled || !this.current) return { enabled, compactContext: '', turnCount: 0, charCount: 0 }
    const headingChars = this.current.topicTitle ? `Topic: ${this.current.topicTitle}\n\n`.length : 0
    const limited = limitTextSessionTurns(this.current.turns, maxTurns, Math.max(0, maxChars - headingChars))
    const compactContext = formatTextSessionContext(this.current.topicTitle, limited, maxChars)
    return {
      enabled,
      session: { ...this.current, turns: this.current.turns.map((turn) => ({ ...turn })) },
      compactContext,
      turnCount: limited.length,
      charCount: compactContext.length
    }
  }
}
