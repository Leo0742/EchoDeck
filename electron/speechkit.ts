import { randomUUID } from 'node:crypto'
import type { BrowserWindow } from 'electron'
import * as grpc from '@grpc/grpc-js'
import * as protoLoader from '@grpc/proto-loader'
import type { AppStatus, SttEvent, TranscriptSegment } from '../src/types'
import { config, protoPath } from './config'

interface Alternative {
  text?: string
  startTimeMs?: string | number
  endTimeMs?: string | number
}

interface StreamingResponse {
  audioCursors?: { finalIndex?: string | number }
  partial?: { alternatives?: Alternative[] }
  final?: { alternatives?: Alternative[] }
  finalRefinement?: { normalizedText?: { alternatives?: Alternative[] } }
  statusCode?: { codeType?: string | number; message?: string }
}

type DuplexCall = grpc.ClientDuplexStream<Record<string, unknown>, StreamingResponse>

const numberValue = (value: string | number | undefined) => Number(value ?? 0)

export class SpeechKitStream {
  private call: DuplexCall | null = null
  private client: grpc.Client | null = null
  private shouldRun = false
  private reconnectAttempt = 0
  private reconnectTimer: NodeJS.Timeout | null = null
  private rolloverTimer: NodeJS.Timeout | null = null
  private sessionStartedAt = 0
  private generation = 0
  private normalizedByIndex = new Map<number, TranscriptSegment>()

  constructor(private readonly window: BrowserWindow) {}

  private emit(event: SttEvent) {
    if (!this.window.isDestroyed()) this.window.webContents.send('stt:event', event)
  }

  private status(status: AppStatus, message?: string) {
    this.emit({ type: 'status', status, message })
  }

  start() {
    if (!config.yandexApiKey) throw new Error('Missing YANDEX_API_KEY in .env')
    if (!config.yandexFolderId) throw new Error('Missing YANDEX_FOLDER_ID in .env')
    if (this.shouldRun && this.call) return
    this.shouldRun = true
    this.reconnectAttempt = 0
    this.open()
  }

  write(chunk: Buffer) {
    if (!this.call || !this.shouldRun || chunk.byteLength === 0) return
    this.call.write({ chunk: { data: chunk } })
  }

  stop() {
    this.shouldRun = false
    this.generation += 1
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    if (this.rolloverTimer) clearTimeout(this.rolloverTimer)
    this.reconnectTimer = null
    this.rolloverTimer = null
    this.call?.end()
    this.call?.cancel()
    this.call = null
    this.client?.close()
    this.client = null
    this.emit({ type: 'partial', partial: null })
    this.status('idle')
  }

  private open() {
    const generation = ++this.generation
    const definition = protoLoader.loadSync(protoPath(), {
      keepCase: false,
      longs: String,
      enums: String,
      defaults: false,
      oneofs: true
    })
    const loaded = grpc.loadPackageDefinition(definition) as unknown as {
      speechkit: { stt: { v3: { Recognizer: new (target: string, credentials: grpc.ChannelCredentials) => grpc.Client & {
        recognizeStreaming: (metadata: grpc.Metadata) => DuplexCall
      } } } }
    }
    const Recognizer = loaded.speechkit.stt.v3.Recognizer
    this.client = new Recognizer('stt.api.cloud.yandex.net:443', grpc.credentials.createSsl())
    const metadata = new grpc.Metadata()
    metadata.set('authorization', `Api-Key ${config.yandexApiKey}`)

    const rawCall = (this.client as grpc.Client & { recognizeStreaming: (metadata: grpc.Metadata) => DuplexCall })
      .recognizeStreaming(metadata)
    this.call = rawCall
    this.sessionStartedAt = Date.now()

    rawCall.on('data', (response: StreamingResponse) => this.handleResponse(response))
    rawCall.on('error', (error: grpc.ServiceError) => {
      if (generation !== this.generation || !this.shouldRun) return
      this.call = null
      this.scheduleReconnect(error.message)
    })
    rawCall.on('end', () => {
      if (generation !== this.generation || !this.shouldRun || this.call === null) return
      this.call = null
      this.scheduleReconnect('SpeechKit closed the stream')
    })

    const languageRestriction = {
      restrictionType: 'WHITELIST',
      languageCode: [config.yandexSttLanguage]
    }

    rawCall.write({
      sessionOptions: {
        recognitionModel: {
          model: 'general',
          audioFormat: {
            rawAudio: {
              audioEncoding: 'LINEAR16_PCM',
              sampleRateHertz: config.yandexSttSampleRate,
              audioChannelCount: 1
            }
          },
          textNormalization: {
            textNormalization: 'TEXT_NORMALIZATION_ENABLED',
            profanityFilter: false,
            literatureText: false
          },
          languageRestriction,
          audioProcessingType: 'REAL_TIME'
        },
        eouClassifier: {
          defaultClassifier: {
            type: 'DEFAULT',
            maxPauseBetweenWordsHintMs: 650
          }
        }
      }
    })

    this.reconnectAttempt = 0
    this.status('listening')
    this.rolloverTimer = setTimeout(() => {
      if (!this.shouldRun || generation !== this.generation) return
      this.status('reconnecting', 'Refreshing the SpeechKit stream')
      rawCall.end()
      rawCall.cancel()
      this.call = null
      this.open()
    }, 4.75 * 60 * 1000)
  }

  private handleResponse(response: StreamingResponse) {
    if (response.partial) {
      const alternative = response.partial.alternatives?.[0]
      const text = alternative?.text?.trim()
      this.emit({
        type: 'partial',
        partial: text ? { timestamp: this.sessionStartedAt + numberValue(alternative!.startTimeMs), text } : null
      })
      return
    }

    if (response.final) {
      const alternative = response.final.alternatives?.[0]
      const text = alternative?.text?.trim()
      if (!text) return
      const rawFinalIndex = response.audioCursors?.finalIndex
      const finalIndex = numberValue(rawFinalIndex)
      const hasFinalIndex = rawFinalIndex !== undefined
      const segment: TranscriptSegment = {
        id: hasFinalIndex ? `final-${this.generation}-${finalIndex}` : randomUUID(),
        timestampStart: this.sessionStartedAt + numberValue(alternative!.startTimeMs),
        timestampEnd: this.sessionStartedAt + numberValue(alternative!.endTimeMs),
        text
      }
      if (hasFinalIndex) this.normalizedByIndex.set(finalIndex, segment)
      this.emit({ type: 'final', segment })
      this.emit({ type: 'partial', partial: null })
      return
    }

    if (response.finalRefinement?.normalizedText) {
      const alternative = response.finalRefinement.normalizedText.alternatives?.[0]
      const text = alternative?.text?.trim()
      if (!text) return
      const index = numberValue((response.finalRefinement as { finalIndex?: number }).finalIndex)
      const previous = this.normalizedByIndex.get(index)
      const segment: TranscriptSegment = {
        id: previous?.id ?? `final-${this.generation}-${index}`,
        timestampStart: this.sessionStartedAt + numberValue(alternative!.startTimeMs),
        timestampEnd: this.sessionStartedAt + numberValue(alternative!.endTimeMs),
        text
      }
      this.normalizedByIndex.set(index, segment)
      this.emit({ type: 'final', segment })
      return
    }

    if (response.statusCode?.message && response.statusCode.codeType === 'WARNING') {
      this.status('listening', response.statusCode.message)
    }
  }

  private scheduleReconnect(reason: string) {
    if (!this.shouldRun) return
    if (this.rolloverTimer) clearTimeout(this.rolloverTimer)
    const delay = Math.min(8000, 500 * 2 ** this.reconnectAttempt++)
    this.status('reconnecting', reason)
    this.reconnectTimer = setTimeout(() => {
      if (!this.shouldRun) return
      try {
        this.open()
      } catch (error) {
        this.scheduleReconnect(error instanceof Error ? error.message : String(error))
      }
    }, delay)
  }
}
