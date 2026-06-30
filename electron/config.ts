import path from 'node:path'
import { app } from 'electron'
import dotenv from 'dotenv'

dotenv.config({ path: path.join(process.cwd(), '.env') })

const positiveInt = (value: string | undefined, fallback: number) => {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

export const config = {
  yandexApiKey: process.env.YANDEX_API_KEY?.trim() ?? '',
  yandexFolderId: process.env.YANDEX_FOLDER_ID?.trim() ?? '',
  yandexSttLanguage: process.env.YANDEX_STT_LANGUAGE?.trim() || 'en-US',
  yandexSttSampleRate: positiveInt(process.env.YANDEX_STT_SAMPLE_RATE, 16000),
  yandexGptProModelUri: process.env.YANDEX_GPT_PRO_MODEL_URI?.trim() ?? '',
  yandexGptLiteModelUri: process.env.YANDEX_GPT_LITE_MODEL_URI?.trim() ?? '',
  polzaApiKey: process.env.POLZA_API_KEY?.trim() ?? '',
  polzaBaseUrl: (process.env.POLZA_BASE_URL?.trim() || 'https://polza.ai/api/v1').replace(/\/$/, ''),
  polzaModel: process.env.POLZA_MODEL?.trim() || 'openai/gpt-5.5',
  answerLanguage: process.env.ANSWER_LANGUAGE?.trim().toLowerCase() || 'en',
  answerHotkey: (process.env.ANSWER_HOTKEY?.trim() || 'H').slice(0, 1).toUpperCase(),
  transcriptWindowSeconds: positiveInt(process.env.TRANSCRIPT_WINDOW_SECONDS, 15)
}

export function protoPath() {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'proto', 'speechkit-stt-v3.proto')
    : path.join(app.getAppPath(), 'electron', 'proto', 'speechkit-stt-v3.proto')
}

export function safeConfig() {
  const missing: string[] = []
  if (!config.yandexApiKey) missing.push('YANDEX_API_KEY')
  if (!config.yandexFolderId) missing.push('YANDEX_FOLDER_ID')
  if (!config.yandexGptProModelUri) missing.push('YANDEX_GPT_PRO_MODEL_URI')
  if (!config.yandexGptLiteModelUri) missing.push('YANDEX_GPT_LITE_MODEL_URI')
  if (!config.polzaApiKey) missing.push('POLZA_API_KEY')

  return {
    answerHotkey: config.answerHotkey,
    transcriptWindowSeconds: config.transcriptWindowSeconds,
    sampleRate: config.yandexSttSampleRate,
    language: config.yandexSttLanguage,
    missing
  }
}
