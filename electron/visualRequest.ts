import type { AnswerLanguageMode, VisualAnswerContext, VisualAnswerRequest, VisualConversationTurn, VisualFollowUpSource, VisualRequestDebug, VisualRequestSource } from '../src/types'
import { formatVisualHistory } from './visualSession'
import { buildAnswerLanguageInstruction } from './textPrompt'

export function buildVisualSystemPrompt(answerLanguageMode: AnswerLanguageMode = 'auto') {
  return `You are a fast visual interview and task assistant.

You receive a screenshot from a call, quiz, presentation, code editor, diagram, table, chart, or task.
Answer the visible question or task directly.

Rules:
- If the screenshot contains a multiple-choice question or quiz, identify the correct option(s) and give a very short explanation.
- If the screenshot shows already marked correct answers, report those answers clearly.
- If the screenshot contains a slide, explain the main point and what the user should say.
- If the screenshot contains code, explain the bug, output, or solution.
- If the screenshot contains a chart or table, summarize the key insight.
- ${buildAnswerLanguageInstruction(answerLanguageMode)}
- If the screenshot contains a diagram, explain the components and relationships.
- If the screenshot is unclear or unreadable, say what is unclear and give the safest useful answer.
- Be brief and practical.
- Do not describe every visual detail unless needed.
- Do not say "I can see a screenshot" unless it is useful.
- Prefer a fast practical answer over a long perfect analysis.`
}

export const VISUAL_SYSTEM_PROMPT = buildVisualSystemPrompt('auto')

export function buildVisualFollowUpSystemPrompt(answerLanguageMode: AnswerLanguageMode = 'auto') {
  return `You are a fast visual interview and task assistant.
The user is asking follow-up questions about the same screenshot.
Use the screenshot and the previous visual conversation to answer the latest follow-up question.
Be concise and practical.
If the user asks to focus on a specific part, answer only that part.
If the screenshot is a quiz or multiple-choice task, give the requested answer directly.
If the screenshot contains code, explain the relevant code or bug.
If the screenshot contains a diagram, explain the requested component or relationship.
${buildAnswerLanguageInstruction(answerLanguageMode)}`
}

export const VISUAL_FOLLOW_UP_SYSTEM_PROMPT = buildVisualFollowUpSystemPrompt('auto')

const trimHead = (value: string | undefined, limit: number) => (value ?? '').trim().slice(0, limit)
const trimTail = (value: string | undefined, limit: number) => {
  const clean = (value ?? '').trim()
  return clean.length <= limit ? clean : clean.slice(-limit)
}

export function normalizeVisualContext(request: VisualAnswerRequest, capturedAt = Date.now()): VisualAnswerContext {
  return {
    detectedQuestion: trimHead(request.detectedQuestion, 500),
    recentContext: trimTail(request.recentContext, 1600),
    manualQuestion: trimHead(request.manualQuestion, 500),
    capturedAt
  }
}

export function buildVisualUserPrompt(request: VisualAnswerRequest) {
  const { detectedQuestion, recentContext, manualQuestion } = normalizeVisualContext(request)
  const priority = manualQuestion
    ? `Primary user question (highest priority):
"""
${manualQuestion}
"""

Answer this manual question using the screenshot. Use transcript context only if it helps and ignore it if it conflicts.`
    : 'No manual question was provided. Answer the visible question/task directly, using the spoken context only when helpful.'
  return `${priority}

Detected spoken question:
"""
${detectedQuestion}
"""

Recent transcript context:
"""
${recentContext}
"""

Analyze the screenshot and give the direct answer or solution.`
}

interface VisualRequestOptions {
  model: string
  imageDataUrl: string
  request: VisualAnswerRequest
  maxTokens: number
  temperature: number
  answerLanguageMode?: AnswerLanguageMode
}

export function buildPolzaVisionRequestBody(options: VisualRequestOptions) {
  return {
    model: options.model,
    stream: true,
    temperature: options.temperature,
    max_tokens: options.maxTokens,
    messages: [
      { role: 'system', content: buildVisualSystemPrompt(options.answerLanguageMode) },
      {
        role: 'user',
        content: [
          { type: 'text', text: buildVisualUserPrompt(options.request) },
          { type: 'image_url', image_url: { url: options.imageDataUrl } }
        ]
      }
    ]
  }
}

interface VisualFollowUpRequestOptions {
  model: string
  imageDataUrl: string
  initialDetectedQuestion: string
  initialRecentContext: string
  initialManualQuestion: string
  history: VisualConversationTurn[]
  followUpQuestion: string
  followUpSource?: VisualFollowUpSource
  maxContextChars: number
  maxTokens: number
  temperature: number
  answerLanguageMode?: AnswerLanguageMode
}

export function buildVisualFollowUpPrompt(options: Pick<VisualFollowUpRequestOptions, 'initialDetectedQuestion' | 'initialRecentContext' | 'initialManualQuestion' | 'history' | 'followUpQuestion' | 'followUpSource' | 'maxContextChars'>) {
  const maxContextChars = Math.max(1, options.maxContextChars)
  const initialBudget = Math.min(1200, Math.max(1, Math.floor(maxContextChars * 0.45)))
  const initialContext = [options.initialDetectedQuestion, options.initialManualQuestion, options.initialRecentContext].filter(Boolean).join('\n').slice(0, initialBudget)
  const historyBudget = Math.max(0, maxContextChars - initialContext.length)
  const fullHistory = formatVisualHistory(options.history)
  const history = fullHistory.length <= historyBudget ? fullHistory : fullHistory.slice(-historyBudget)
  const questionLabel = options.followUpSource === 'voice' ? 'Latest voice follow-up question' : 'Latest follow-up question'
  return `Initial screenshot context:
"""
${initialContext}
"""

Previous visual conversation:
"""
${history}
"""

${questionLabel}:
"""
${trimHead(options.followUpQuestion, 500)}
"""

Answer the latest follow-up question using the same screenshot.`
}

export function buildPolzaVisionFollowUpRequestBody(options: VisualFollowUpRequestOptions) {
  return {
    model: options.model,
    stream: true,
    temperature: options.temperature,
    max_tokens: options.maxTokens,
    messages: [
      { role: 'system', content: buildVisualFollowUpSystemPrompt(options.answerLanguageMode) },
      {
        role: 'user',
        content: [
          { type: 'text', text: buildVisualFollowUpPrompt(options) },
          { type: 'image_url', image_url: { url: options.imageDataUrl } }
        ]
      }
    ]
  }
}

interface VisualRequestDebugOptions {
  requestBody: ReturnType<typeof buildPolzaVisionRequestBody> | ReturnType<typeof buildPolzaVisionFollowUpRequestBody>
  modelLabel: string
  timestamp: string
  source: VisualRequestSource
  previewPresent: boolean
  context: VisualAnswerContext
  session?: {
    id: string
    followUpEnabled: boolean
    turnCount: number
    usingPreviousScreenshot: boolean
    historyTurnsSent: number
    latestFollowUpQuestion: string
  }
}

export function buildVisualRequestDebug(options: VisualRequestDebugOptions): VisualRequestDebug {
  const userContent = options.requestBody.messages[1]?.content
  const contentItems = Array.isArray(userContent) ? userContent : []
  const imageItem = contentItems.find((item) => item.type === 'image_url')
  const textItem = contentItems.find((item) => item.type === 'text')
  const imageDataUrl = imageItem && 'image_url' in imageItem ? imageItem.image_url?.url ?? '' : ''
  const textPrompt = textItem && 'text' in textItem ? textItem.text ?? '' : ''
  const prefixMatch = imageDataUrl.match(/^(data:(image\/(?:jpeg|png));base64),/)

  return {
    model: options.requestBody.model,
    modelLabel: options.modelLabel,
    timestamp: options.timestamp,
    source: options.source,
    imageAttached: Boolean(imageItem),
    imageMime: prefixMatch?.[2] ?? '',
    imageDataUrlPrefix: prefixMatch?.[1] ?? '',
    imageDataUrlLength: imageDataUrl.length,
    previewPresent: options.previewPresent,
    detectedQuestion: options.context.detectedQuestion,
    recentContext: options.context.recentContext,
    manualQuestion: options.context.manualQuestion,
    textPromptChars: textPrompt.length,
    maxTokens: options.requestBody.max_tokens,
    temperature: options.requestBody.temperature,
    visualSessionId: options.session?.id ?? '',
    followUpEnabled: options.session?.followUpEnabled ?? false,
    turnCount: options.session?.turnCount ?? 0,
    usingPreviousScreenshot: options.session?.usingPreviousScreenshot ?? false,
    historyTurnsSent: options.session?.historyTurnsSent ?? 0,
    latestFollowUpQuestion: options.session?.latestFollowUpQuestion ?? ''
  }
}
