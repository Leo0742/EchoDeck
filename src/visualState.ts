import type { ScreenCaptureDiagnostic, VisualAnswerContext, VisualAnswerEvent, VisualConversationTurn, VisualOperation, VisualRequestDebug, VisualStatus } from './types'

export interface VisualAnswerState {
  status: VisualStatus
  text: string
  error?: string
  errorKind?: 'permission' | 'timeout' | 'provider' | 'capture'
  requestedAt?: number
  firstTokenMs?: number
  completeMs?: number
  screenshotPreview?: string
  lastContext?: VisualAnswerContext
  requestDebug?: VisualRequestDebug
  captureDiagnostic?: ScreenCaptureDiagnostic
  operation?: VisualOperation
  sessionId?: string
  sessionCreatedAt?: string
  hasScreenshot: boolean
  turns: VisualConversationTurn[]
}

export const initialVisualAnswerState: VisualAnswerState = { status: 'idle', text: '', hasScreenshot: false, turns: [] }

export function beginVisualAnswerRequest(now = Date.now()): VisualAnswerState {
  return { status: 'capturing', operation: 'initial', text: '', requestedAt: now, hasScreenshot: false, turns: [] }
}

export function beginVisualFollowUpRequest(state: VisualAnswerState, now = Date.now()): VisualAnswerState {
  return {
    ...state,
    status: 'sending',
    operation: 'follow-up',
    text: '',
    error: undefined,
    errorKind: undefined,
    requestedAt: now,
    firstTokenMs: undefined,
    completeMs: undefined
  }
}

export function reduceVisualAnswerEvent(state: VisualAnswerState, event: VisualAnswerEvent, now = Date.now()): VisualAnswerState {
  if (event.type === 'chunk') {
    const turns = event.turnId
      ? state.turns.map((turn) => turn.id === event.turnId ? { ...turn, text: turn.text + event.text } : turn)
      : state.turns
    return {
      ...state,
      status: 'streaming',
      text: state.text + event.text,
      error: undefined,
      turns,
      firstTokenMs: state.firstTokenMs ?? (state.requestedAt ? now - state.requestedAt : undefined)
    }
  }
  if (event.type === 'error') {
    return {
      ...state,
      status: 'error',
      error: event.message,
      errorKind: event.kind,
      captureDiagnostic: event.diagnostic,
      completeMs: state.requestedAt ? now - state.requestedAt : undefined
    }
  }
  if (event.status === 'capturing') return { status: 'capturing', operation: 'initial', text: '', requestedAt: state.requestedAt ?? now, hasScreenshot: false, turns: [] }
  if (event.status === 'idle') return { ...state, status: 'idle' }
  return {
    ...state,
    status: event.status,
    screenshotPreview: event.screenshotPreview ?? state.screenshotPreview,
    lastContext: event.context ?? state.lastContext,
    requestDebug: event.requestDebug ?? state.requestDebug,
    operation: event.operation ?? state.operation,
    sessionId: event.session?.id ?? state.sessionId,
    sessionCreatedAt: event.session?.createdAt ?? state.sessionCreatedAt,
    hasScreenshot: event.session?.hasScreenshot ?? state.hasScreenshot,
    turns: event.session?.turns ?? state.turns,
    firstTokenMs: event.status === 'streaming'
      ? state.firstTokenMs ?? (state.requestedAt ? now - state.requestedAt : undefined)
      : state.firstTokenMs,
    completeMs: event.status === 'complete' && state.requestedAt ? now - state.requestedAt : state.completeMs
  }
}
