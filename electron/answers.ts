import type { BrowserWindow } from 'electron'
import type { AnswerEvent, AnswerModel, AskRequest, ProviderId, TextContextEvent } from '../src/types'
import { modelsForMode } from '../src/answerModels'
import { config } from './config'
import { consumeSse } from './sse'
import { buildPolzaRequestBody, buildYandexRequestBody, retryReasoningMode } from './answerRequests'
import { buildTextSystemInstruction, buildTextUserPrompt } from './textPrompt'
import { selectPreferredSessionAnswer, TextSessionStore, type TextAnswerCandidate } from './textSession'

export const SYSTEM_INSTRUCTION = buildTextSystemInstruction(config.answerLanguageMode)

type Emit = (event: AnswerEvent) => void

function readableError(error: unknown) {
  if (error instanceof Error) return error.message
  return String(error)
}

async function requireOk(response: Response, provider: string) {
  if (response.ok) return
  const body = (await response.text()).slice(0, 500)
  throw new Error(`${provider} request failed (${response.status}): ${body || response.statusText}`)
}

function requestError(provider: string, response: Response, body: string) {
  return new Error(`${provider} request failed (${response.status}): ${body.slice(0, 500) || response.statusText}`)
}

async function streamYandex(
  answerModel: AnswerModel,
  prompt: string,
  signal: AbortSignal,
  emit: Emit
) {
  const provider = answerModel.id
  if (!config.yandexApiKey) throw new Error('Missing YANDEX_API_KEY in .env')
  if (!config.yandexFolderId) throw new Error('Missing YANDEX_FOLDER_ID in .env')
  if (!answerModel.modelUriEnv) throw new Error(`${answerModel.label} has no MODEL_URI_ENV configured`)
  const model = process.env[answerModel.modelUriEnv]?.trim()
  if (!model) throw new Error(`Missing ${answerModel.modelUriEnv} in .env`)

  const response = await fetch('https://ai.api.cloud.yandex.net/v1/responses', {
    method: 'POST',
    signal,
    headers: {
      Authorization: `Api-Key ${config.yandexApiKey}`,
      'x-folder-id': config.yandexFolderId,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(buildYandexRequestBody({
      model,
      prompt,
      systemInstruction: SYSTEM_INSTRUCTION,
      temperature: config.answerTemperature,
      maxTokens: config.answerMaxTokens
    }))
  })
  await requireOk(response, provider)
  if (!response.body) throw new Error(`${provider} returned an empty stream`)

  let received = false
  await consumeSse(response.body, ({ data }) => {
    if (data === '[DONE]') return
    let payload: { type?: string; delta?: string; error?: { message?: string } }
    try {
      payload = JSON.parse(data)
    } catch {
      throw new Error(`${provider} returned malformed SSE data`)
    }
    if (payload.error?.message) throw new Error(payload.error.message)
    if (payload.type === 'response.output_text.delta' && payload.delta) {
      if (!received) emit({ provider, type: 'status', status: 'streaming' })
      received = true
      emit({ provider, type: 'chunk', text: payload.delta })
    }
  })
}

async function streamPolza(answerModel: AnswerModel, prompt: string, signal: AbortSignal, emit: Emit) {
  const provider = answerModel.id
  if (!config.polzaApiKey) throw new Error('Missing POLZA_API_KEY in .env')
  if (!answerModel.model) throw new Error(`${answerModel.label} has no MODEL configured`)

  const request = (reasoningMode: AnswerModel['reasoning']) => fetch(`${config.polzaBaseUrl}/chat/completions`, {
      method: 'POST',
      signal,
      headers: {
        Authorization: `Bearer ${config.polzaApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(buildPolzaRequestBody({
        model: answerModel.model!,
        prompt,
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: config.answerTemperature,
        maxTokens: config.answerMaxTokens
      }, reasoningMode))
    })

  let activeReasoning = answerModel.reasoning
  let response = await request(activeReasoning)
  if (!response.ok) {
    const body = await response.text()
    const retryMode = retryReasoningMode(activeReasoning, body)
    if (retryMode) {
      console.warn(`[EchoDeck] ${answerModel.label} requires reasoning; retrying once with ${retryMode} effort.`)
      activeReasoning = retryMode
      response = await request(retryMode)
    } else {
      throw requestError(answerModel.label, response, body)
    }
  }
  await requireOk(response, answerModel.label)
  if (!response.body) throw new Error(`${answerModel.label} returned an empty stream`)

  let received = false
  const consumeResponse = async (streamResponse: Response) => {
    if (!streamResponse.body) throw new Error(`${answerModel.label} returned an empty stream`)
    await consumeSse(streamResponse.body, ({ data }) => {
      if (data === '[DONE]') return
      let payload: { choices?: Array<{ delta?: { content?: string } }>; error?: { message?: string } }
      try {
        payload = JSON.parse(data)
      } catch {
        throw new Error(`${answerModel.label} returned malformed SSE data`)
      }
      if (payload.error?.message) throw new Error(payload.error.message)
      const chunk = payload.choices?.[0]?.delta?.content
      if (chunk) {
        if (!received) emit({ provider, type: 'status', status: 'streaming' })
        received = true
        emit({ provider, type: 'chunk', text: chunk })
      }
    })
  }

  try {
    await consumeResponse(response)
  } catch (error) {
    const retryMode = received ? null : retryReasoningMode(activeReasoning, readableError(error))
    if (!retryMode) throw error
    console.warn(`[EchoDeck] ${answerModel.label} requires reasoning; retrying once with ${retryMode} effort.`)
    activeReasoning = retryMode
    response = await request(activeReasoning)
    await requireOk(response, answerModel.label)
    await consumeResponse(response)
  }
}

export class AnswerCoordinator {
  private controller: AbortController | null = null
  private readonly textSession = new TextSessionStore(undefined, config.autoAnswerCooldownMs)

  constructor(private readonly window: BrowserWindow) {}

  private emitTextContext(cleared = false) {
    const event: TextContextEvent = { snapshot: this.getTextContext(), ...(cleared ? { cleared: true } : {}) }
    if (!this.window.isDestroyed()) this.window.webContents.send('text-context:event', event)
  }

  getTextContext() {
    return this.textSession.snapshot(config.textContext.enabled, config.textContext.maxTurns, config.textContext.maxChars)
  }

  newTopic() {
    this.textSession.clear()
    this.emitTextContext(true)
  }

  async ask(request: AskRequest) {
    const text = request.text.trim()
    if (!text) throw new Error(request.source === 'transcript' ? 'Transcript buffer is empty' : 'Question is empty')

    this.controller?.abort()
    this.controller = new AbortController()
    const signal = this.controller.signal
    const question = (request.questionText || text).trim()
    const questionResult = config.textContext.enabled ? this.textSession.addQuestion(question) : undefined
    const textContext = this.getTextContext()
    if (questionResult?.added) this.emitTextContext()
    const prompt = buildTextUserPrompt({
      request: { ...request, text },
      compactTextContext: textContext.compactContext,
      contextEnabled: config.textContext.enabled
    })
    const emit: Emit = (event) => {
      if (!this.window.isDestroyed()) this.window.webContents.send('answer:event', event)
    }

    const jobs = modelsForMode(config.answerModels, request.benchmarkMode === true)
    const answerCandidates: TextAnswerCandidate[] = []

    await Promise.allSettled(
      jobs.map(async (answerModel) => {
        const provider: ProviderId = answerModel.id
        const providerController = new AbortController()
        const abortProvider = () => providerController.abort()
        signal.addEventListener('abort', abortProvider, { once: true })
        let firstTokenSeen = false
        let timedOut = false
        let answerText = ''
        const timeout = setTimeout(() => {
          if (firstTokenSeen || signal.aborted) return
          timedOut = true
          providerController.abort()
          emit({
            provider,
            type: 'error',
            message: `Timed out waiting for first token after ${config.answerProviderFirstTokenTimeoutMs}ms`,
            kind: 'timeout'
          })
        }, config.answerProviderFirstTokenTimeoutMs)
        const providerEmit: Emit = (event) => {
          if ((event.type === 'chunk' || event.type === 'status' && event.status === 'streaming') && !firstTokenSeen) {
            firstTokenSeen = true
            clearTimeout(timeout)
          }
          if (event.type === 'chunk') answerText += event.text
          emit(event)
        }
        emit({ provider, type: 'status', status: 'loading' })
        try {
          const providerRun = answerModel.provider === 'yandex'
            ? () => streamYandex(answerModel, prompt, providerController.signal, providerEmit)
            : () => streamPolza(answerModel, prompt, providerController.signal, providerEmit)
          await providerRun()
          if (!timedOut) {
            emit({ provider, type: 'status', status: 'done' })
            answerCandidates.push({ modelId: answerModel.id, modelLabel: answerModel.label, text: answerText, successful: Boolean(answerText.trim()) })
          }
        } catch (error) {
          if (signal.aborted || timedOut) return
          emit({ provider, type: 'error', message: readableError(error), kind: 'error' })
        } finally {
          clearTimeout(timeout)
          signal.removeEventListener('abort', abortProvider)
        }
      })
    )
    if (!signal.aborted && questionResult) {
      const stored = this.textSession.storeAnswer(questionResult.questionTurnId, selectPreferredSessionAnswer(answerCandidates))
      if (stored) this.emitTextContext()
    }
  }

  stop() {
    this.controller?.abort()
    this.controller = null
  }
}
