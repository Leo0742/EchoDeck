import type { BrowserWindow } from 'electron'
import type { AnswerEvent, AskRequest, ProviderId } from '../src/types'
import { config } from './config'
import { consumeSse } from './sse'

const answerLanguageRule = config.answerLanguage === 'auto'
  ? 'Match the language of the question. If it is English, use simple B1 English.'
  : config.answerLanguage.startsWith('ru')
    ? 'Always answer in Russian, regardless of the language of the question.'
    : 'Always answer in clear, simple B1 English, regardless of the language of the question.'

export const SYSTEM_INSTRUCTION = `You are a fast oral exam and interview assistant.
You receive a raw live transcript from the last few seconds.
Your job is to detect the actual question and answer it briefly and directly.

Rules:
- ${answerLanguageRule}
- Give 2-4 short sentences.
- Do not mention that this is a transcript.
- Do not explain your reasoning.
- If there is no clear question, write exactly: No clear question detected.
- Prefer a fast useful answer over a long perfect answer.`

const asUserPrompt = ({ source, text }: AskRequest) =>
  source === 'transcript'
    ? `Transcript from the last ${config.transcriptWindowSeconds} seconds:\n\"\"\"\n${text}\n\"\"\"\n\nFind the actual question inside this transcript and answer it.`
    : text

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

async function streamYandex(
  provider: ProviderId,
  model: string,
  prompt: string,
  signal: AbortSignal,
  emit: Emit
) {
  if (!config.yandexApiKey) throw new Error('Missing YANDEX_API_KEY in .env')
  if (!config.yandexFolderId) throw new Error('Missing YANDEX_FOLDER_ID in .env')
  if (!model) throw new Error(`Missing ${provider === 'yandex-pro' ? 'YANDEX_GPT_PRO_MODEL_URI' : 'YANDEX_GPT_LITE_MODEL_URI'} in .env`)

  const response = await fetch('https://ai.api.cloud.yandex.net/v1/responses', {
    method: 'POST',
    signal,
    headers: {
      Authorization: `Api-Key ${config.yandexApiKey}`,
      'x-folder-id': config.yandexFolderId,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model,
      instructions: SYSTEM_INSTRUCTION,
      input: prompt,
      stream: true,
      store: false,
      temperature: 0.2,
      max_output_tokens: 180,
      stream_options: { include_obfuscation: false }
    })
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

async function streamPolza(prompt: string, signal: AbortSignal, emit: Emit) {
  const provider: ProviderId = 'polza'
  if (!config.polzaApiKey) throw new Error('Missing POLZA_API_KEY in .env')

  const response = await fetch(`${config.polzaBaseUrl}/chat/completions`, {
    method: 'POST',
    signal,
    headers: {
      Authorization: `Bearer ${config.polzaApiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: config.polzaModel,
      stream: true,
      max_tokens: 180,
      temperature: 0.2,
      messages: [
        { role: 'system', content: SYSTEM_INSTRUCTION },
        { role: 'user', content: prompt }
      ]
    })
  })
  await requireOk(response, 'Polza')
  if (!response.body) throw new Error('Polza returned an empty stream')

  let received = false
  await consumeSse(response.body, ({ data }) => {
    if (data === '[DONE]') return
    let payload: { choices?: Array<{ delta?: { content?: string } }>; error?: { message?: string } }
    try {
      payload = JSON.parse(data)
    } catch {
      throw new Error('Polza returned malformed SSE data')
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

export class AnswerCoordinator {
  private controller: AbortController | null = null

  constructor(private readonly window: BrowserWindow) {}

  async ask(request: AskRequest) {
    const text = request.text.trim()
    if (!text) throw new Error(request.source === 'transcript' ? 'Transcript buffer is empty' : 'Question is empty')

    this.controller?.abort()
    this.controller = new AbortController()
    const signal = this.controller.signal
    const prompt = asUserPrompt({ ...request, text })
    const emit: Emit = (event) => {
      if (!this.window.isDestroyed()) this.window.webContents.send('answer:event', event)
    }

    const jobs: Array<[ProviderId, () => Promise<void>]> = [
      ['yandex-pro', () => streamYandex('yandex-pro', config.yandexGptProModelUri, prompt, signal, emit)],
      ['yandex-lite', () => streamYandex('yandex-lite', config.yandexGptLiteModelUri, prompt, signal, emit)],
      ['polza', () => streamPolza(prompt, signal, emit)]
    ]

    await Promise.allSettled(
      jobs.map(async ([provider, run]) => {
        emit({ provider, type: 'status', status: 'loading' })
        try {
          await run()
          emit({ provider, type: 'status', status: 'done' })
        } catch (error) {
          if (signal.aborted) return
          emit({ provider, type: 'error', message: readableError(error) })
        }
      })
    )
  }

  stop() {
    this.controller?.abort()
    this.controller = null
  }
}
