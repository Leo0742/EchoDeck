import type { BrowserWindow } from 'electron'
import type { VisualAnswerContext, VisualAnswerEvent, VisualAnswerRequest, VisualFollowUpRequest } from '../src/types'
import { config } from './config'
import { ReplaceableRequest } from './replaceableRequest'
import { captureWithWindowHidden } from './captureFlow'
import { captureScreenAtCursor, ScreenCapturePermissionError, VisualCaptureError } from './screenCapture'
import { consumeSse } from './sse'
import { limitVisualHistory, VisualSessionStore } from './visualSession'
import {
  buildPolzaVisionFollowUpRequestBody,
  buildPolzaVisionRequestBody,
  buildVisualRequestDebug,
  normalizeVisualContext
} from './visualRequest'
import { VISUAL_EVENT_CHANNEL } from '../src/visualIpc'

type VisionRequestBody = ReturnType<typeof buildPolzaVisionRequestBody> | ReturnType<typeof buildPolzaVisionFollowUpRequestBody>

const readableError = (error: unknown) => error instanceof Error ? error.message : String(error)

async function requireOk(response: Response) {
  if (response.ok) return
  const body = (await response.text()).slice(0, 700)
  throw new Error(`Polza vision request failed (${response.status}): ${body || response.statusText}`)
}

export class VisualAnswerCoordinator {
  private readonly request = new ReplaceableRequest()
  private readonly sessions = new VisualSessionStore()
  private activeController?: AbortController

  constructor(private readonly window: BrowserWindow) {}

  private emit(event: VisualAnswerEvent) {
    if (!this.window.isDestroyed()) this.window.webContents.send(VISUAL_EVENT_CHANNEL, event)
  }

  private beginRequest() {
    const controller = this.request.replace()
    this.activeController = controller
    return controller
  }

  private finishRequest(controller: AbortController) {
    this.request.clear(controller)
    if (this.activeController === controller) this.activeController = undefined
  }

  private emitError(error: unknown) {
    if (error instanceof ScreenCapturePermissionError) {
      this.emit({ type: 'error', kind: 'permission', message: error.message, diagnostic: error.diagnostic })
    } else if (error instanceof VisualCaptureError) {
      this.emit({ type: 'error', kind: error.kind, message: error.message })
    } else {
      this.emit({ type: 'error', kind: 'provider', message: readableError(error) })
    }
  }

  private async streamRequest(requestBody: VisionRequestBody, controller: AbortController, assistantTurnId: string) {
    const signal = controller.signal
    let timedOut = false
    let firstTokenSeen = false
    let timeout: ReturnType<typeof setTimeout> | null = null

    try {
      timeout = setTimeout(() => {
        if (firstTokenSeen || signal.aborted) return
        timedOut = true
        controller.abort()
        this.emit({
          type: 'error',
          kind: 'timeout',
          message: `Timed out waiting for the first visual answer token after ${config.vision.timeoutMs}ms`
        })
      }, config.vision.timeoutMs)

      const response = await fetch(`${config.polzaBaseUrl}/chat/completions`, {
        method: 'POST',
        signal,
        headers: {
          Authorization: `Bearer ${config.polzaApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
      })
      await requireOk(response)
      if (!response.body) throw new Error('Polza vision returned an empty stream')

      await consumeSse(response.body, ({ data }) => {
        if (data === '[DONE]') return
        let payload: { choices?: Array<{ delta?: { content?: string } }>; error?: { message?: string } }
        try {
          payload = JSON.parse(data)
        } catch {
          throw new Error('Polza vision returned malformed SSE data')
        }
        if (payload.error?.message) throw new Error(payload.error.message)
        const chunk = payload.choices?.[0]?.delta?.content
        if (!chunk) return
        if (!firstTokenSeen) {
          firstTokenSeen = true
          if (timeout) clearTimeout(timeout)
          this.emit({ type: 'status', status: 'streaming', session: this.sessions.view() })
        }
        this.sessions.appendText(assistantTurnId, chunk)
        this.emit({ type: 'chunk', text: chunk, turnId: assistantTurnId })
      })

      if (!firstTokenSeen) throw new Error('Polza vision completed without answer text')
      this.emit({ type: 'status', status: 'complete', session: this.sessions.view() })
    } catch (error) {
      if (signal.aborted || timedOut) return
      throw error
    } finally {
      if (timeout) clearTimeout(timeout)
    }
  }

  async ask(request: VisualAnswerRequest) {
    const controller = this.beginRequest()
    this.sessions.clear()
    this.emit({ type: 'status', status: 'capturing', operation: 'initial' })
    console.info('[EchoDeck][Visual] capture started', { source: request.source })

    try {
      if (config.vision.provider !== 'polza') throw new Error(`Unsupported VISION_PROVIDER: ${config.vision.provider}. Visual Answer supports only polza.`)
      if (!config.polzaApiKey) throw new Error('Missing POLZA_API_KEY in .env')
      const screenshot = await captureWithWindowHidden({
        window: this.window,
        hideBeforeCapture: config.vision.hideAppBeforeCapture,
        hideDelayMs: config.vision.captureHideDelayMs,
        capture: () => captureScreenAtCursor(config.vision.screenshotMaxWidth, config.vision.jpegQuality)
      })
      console.info('[EchoDeck][Visual] capture succeeded', { width: screenshot.width, height: screenshot.height })
      if (controller.signal.aborted) return

      const context = normalizeVisualContext(request, screenshot.capturedAt)
      const initialUserText = context.manualQuestion || context.detectedQuestion || 'Analyze the visible screenshot.'
      const session = this.sessions.create({
        imageDataUrl: screenshot.imageDataUrl,
        previewDataUrl: screenshot.previewDataUrl,
        initialDetectedQuestion: context.detectedQuestion,
        initialRecentContext: context.recentContext,
        initialManualQuestion: context.manualQuestion,
        source: request.source,
        initialUserText
      })
      const assistantTurn = this.sessions.append('assistant')
      if (!assistantTurn) throw new Error('Could not create the initial visual answer turn')

      const requestBody = buildPolzaVisionRequestBody({
        model: config.vision.model,
        imageDataUrl: session.imageDataUrl,
        request,
        maxTokens: config.vision.maxTokens,
        temperature: config.vision.temperature,
        answerLanguageMode: config.answerLanguageMode
      })
      const requestDebug = buildVisualRequestDebug({
        requestBody,
        modelLabel: config.vision.modelLabel,
        timestamp: new Date(screenshot.capturedAt).toISOString(),
        source: request.source,
        previewPresent: Boolean(session.previewDataUrl),
        context,
        session: {
          id: session.id,
          followUpEnabled: config.vision.followUpEnabled,
          turnCount: session.turns.length,
          usingPreviousScreenshot: false,
          historyTurnsSent: 0,
          latestFollowUpQuestion: ''
        }
      })
      this.emit({
        type: 'status',
        status: 'sending',
        operation: 'initial',
        screenshotPreview: session.previewDataUrl,
        context,
        requestDebug,
        session: this.sessions.view()
      })
      console.info('[EchoDeck][Visual] vision request started', { model: config.vision.model })
      await this.streamRequest(requestBody, controller, assistantTurn.id)
    } catch (error) {
      if (!controller.signal.aborted) {
        console.error('[EchoDeck][Visual] capture/request failed', readableError(error).slice(0, 300))
        this.emitError(error)
      }
    } finally {
      this.finishRequest(controller)
    }
  }

  followUp(request: VisualFollowUpRequest) {
    const question = request.question.trim().slice(0, 500)
    const source = request.source === 'voice' ? 'voice' : 'typed'
    if (source === 'voice' && !config.vision.voiceFollowUpEnabled) return { ok: false, error: 'Voice visual follow-up is disabled' }
    if (source === 'typed' && !config.vision.followUpEnabled) return { ok: false, error: 'Visual follow-up chat is disabled' }
    if (this.activeController) return { ok: false, error: 'A Visual Answer request is already running' }
    const session = this.sessions.get()
    if (!session?.imageDataUrl) return { ok: false, error: 'Capture a screen first.' }
    if (!question) return { ok: false, error: 'Type a follow-up question first.' }

    const history = limitVisualHistory(session.turns, config.vision.followUpHistoryTurns, config.vision.followUpMaxContextChars)
    const controller = this.beginRequest()
    this.sessions.append('user', question, source)
    const assistantTurn = this.sessions.append('assistant')
    if (!assistantTurn) {
      this.finishRequest(controller)
      return { ok: false, error: 'Could not create a visual follow-up turn' }
    }
    void this.runFollowUp(session, history, question, source, assistantTurn.id, controller)
    return { ok: true }
  }

  private async runFollowUp(
    session: NonNullable<ReturnType<VisualSessionStore['get']>>,
    history: ReturnType<typeof limitVisualHistory>,
    question: string,
    source: 'typed' | 'voice',
    assistantTurnId: string,
    controller: AbortController
  ) {
    const context: VisualAnswerContext = {
      detectedQuestion: session.initialDetectedQuestion,
      recentContext: session.initialRecentContext,
      manualQuestion: session.initialManualQuestion,
      capturedAt: Date.parse(session.createdAt)
    }
    try {
      const requestBody = buildPolzaVisionFollowUpRequestBody({
        model: config.vision.model,
        imageDataUrl: session.imageDataUrl,
        initialDetectedQuestion: session.initialDetectedQuestion,
        initialRecentContext: session.initialRecentContext,
        initialManualQuestion: session.initialManualQuestion,
        history,
        followUpQuestion: question,
        followUpSource: source,
        maxContextChars: config.vision.followUpMaxContextChars,
        maxTokens: config.vision.maxTokens,
        temperature: config.vision.temperature,
        answerLanguageMode: config.answerLanguageMode
      })
      const requestDebug = buildVisualRequestDebug({
        requestBody,
        modelLabel: config.vision.modelLabel,
        timestamp: new Date().toISOString(),
        source: 'follow-up',
        previewPresent: Boolean(session.previewDataUrl),
        context,
        session: {
          id: session.id,
          followUpEnabled: true,
          turnCount: session.turns.length,
          usingPreviousScreenshot: true,
          historyTurnsSent: history.length,
          latestFollowUpQuestion: question
        }
      })
      this.emit({
        type: 'status',
        status: 'sending',
        operation: 'follow-up',
        screenshotPreview: session.previewDataUrl,
        context,
        requestDebug,
        session: this.sessions.view()
      })
      await this.streamRequest(requestBody, controller, assistantTurnId)
    } catch (error) {
      if (!controller.signal.aborted) this.emitError(error)
    } finally {
      this.finishRequest(controller)
    }
  }

  cancel() {
    this.request.cancel()
    this.activeController = undefined
    this.emit({ type: 'status', status: 'idle', session: this.sessions.view() })
  }
}
