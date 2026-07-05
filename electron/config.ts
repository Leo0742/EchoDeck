import path from 'node:path'
import { app } from 'electron'
import dotenv from 'dotenv'
import { buildAnswerModels } from '../src/answerModels'
import { buildVisualConfig } from '../src/visualConfig'
import { buildTextContextConfig } from '../src/textContextConfig'
import { buildUiPreferences } from '../src/uiPreferences'
import type { AnswerLanguageMode, VisualShortcutDiagnostic } from '../src/types'

export const envPath = app.isPackaged ? path.join(app.getPath('userData'), '.env') : path.join(process.cwd(), '.env')
dotenv.config({ path: envPath })

const positiveInt = (value: string | undefined, fallback: number) => {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

const numberInRange = (value: string | undefined, fallback: number, min: number, max: number) => {
  const parsed = Number.parseFloat(value ?? '')
  return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : fallback
}

const booleanValue = (value: string | undefined, fallback: boolean) => {
  if (value === undefined) return fallback
  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase())
}

export const config = {
  yandexApiKey: process.env.YANDEX_API_KEY?.trim() ?? '',
  yandexFolderId: process.env.YANDEX_FOLDER_ID?.trim() ?? '',
  yandexSttLanguage: process.env.YANDEX_STT_LANGUAGE?.trim() || 'auto',
  yandexSttSampleRate: positiveInt(process.env.YANDEX_STT_SAMPLE_RATE, 16000),
  answerModels: buildAnswerModels(process.env),
  textContext: buildTextContextConfig(process.env),
  vision: buildVisualConfig(process.env),
  ui: buildUiPreferences(process.env),
  polzaApiKey: process.env.POLZA_API_KEY?.trim() ?? '',
  polzaBaseUrl: (process.env.POLZA_BASE_URL?.trim() || 'https://polza.ai/api/v1').replace(/\/$/, ''),
  answerLanguageMode: (['auto', 'ru', 'en'].includes((process.env.ANSWER_LANGUAGE_MODE || process.env.ANSWER_LANGUAGE || '').trim().toLowerCase())
    ? (process.env.ANSWER_LANGUAGE_MODE || process.env.ANSWER_LANGUAGE)!.trim().toLowerCase()
    : 'auto') as AnswerLanguageMode,
  answerHotkey: (process.env.ANSWER_HOTKEY?.trim() || 'H').slice(0, 1).toUpperCase(),
  transcriptWindowSeconds: positiveInt(process.env.TRANSCRIPT_WINDOW_SECONDS, 15),
  autoAnswer: booleanValue(process.env.AUTO_ANSWER, true),
  autoAnswerOnPartial: booleanValue(process.env.AUTO_ANSWER_ON_PARTIAL, true),
  autoAnswerDebounceMs: positiveInt(process.env.AUTO_ANSWER_DEBOUNCE_MS, 400),
  autoAnswerContextSeconds: positiveInt(process.env.AUTO_ANSWER_CONTEXT_SECONDS, 8),
  autoAnswerMinChars: positiveInt(process.env.AUTO_ANSWER_MIN_CHARS, 20),
  autoAnswerCooldownMs: positiveInt(process.env.AUTO_ANSWER_COOLDOWN_MS, 6000),
  answerProviderFirstTokenTimeoutMs: positiveInt(process.env.ANSWER_PROVIDER_FIRST_TOKEN_TIMEOUT_MS, 10000),
  answerMaxTokens: positiveInt(process.env.ANSWER_MAX_TOKENS, 120),
  answerTemperature: numberInRange(process.env.ANSWER_TEMPERATURE, 0.2, 0, 2),
  compactShortcut: process.env.COMPACT_GLOBAL_SHORTCUT?.trim() || 'CommandOrControl+Shift+C',
  compactShortcutFallback: process.env.COMPACT_GLOBAL_SHORTCUT_FALLBACK?.trim() || 'CommandOrControl+Option+C',
  stealthShortcut: process.env.STEALTH_SHORTCUT?.trim() || 'CommandOrControl+Shift+D'
}

export function protoPath() {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'proto', 'speechkit-stt-v3.proto')
    : path.join(app.getAppPath(), 'electron', 'proto', 'speechkit-stt-v3.proto')
}

export function safeConfig(
  shortcutDiagnostic?: VisualShortcutDiagnostic,
  voiceFollowUpShortcutDiagnostic?: VisualShortcutDiagnostic,
  textNewTopicShortcutDiagnostic?: VisualShortcutDiagnostic,
  compactShortcutDiagnostic?: VisualShortcutDiagnostic
) {
  const missing: string[] = []
  if (!config.yandexApiKey) missing.push('YANDEX_API_KEY')
  if (!config.yandexFolderId) missing.push('YANDEX_FOLDER_ID')
  const enabledModels = config.answerModels.filter((model) => model.enabled)
  for (const model of enabledModels) {
    if (model.provider === 'yandex' && model.modelUriEnv && !process.env[model.modelUriEnv]?.trim()) missing.push(model.modelUriEnv)
  }
  if ((enabledModels.some((model) => model.provider === 'polza') || config.vision.provider === 'polza') && !config.polzaApiKey) missing.push('POLZA_API_KEY')

  return {
    answerHotkey: config.answerHotkey,
    transcriptWindowSeconds: config.transcriptWindowSeconds,
    sampleRate: config.yandexSttSampleRate,
    language: config.yandexSttLanguage,
    answerLanguageMode: config.answerLanguageMode,
    autoAnswer: config.autoAnswer,
    autoAnswerOnPartial: config.autoAnswerOnPartial,
    autoAnswerDebounceMs: config.autoAnswerDebounceMs,
    autoAnswerContextSeconds: config.autoAnswerContextSeconds,
    autoAnswerMinChars: config.autoAnswerMinChars,
    autoAnswerCooldownMs: config.autoAnswerCooldownMs,
    answerProviderFirstTokenTimeoutMs: config.answerProviderFirstTokenTimeoutMs,
    answerModels: config.answerModels.map(({ slot, id, label, provider, model, modelUriEnv, enabled, reasoning }) => ({ slot, id, label, provider, model, modelUriEnv, enabled, reasoning })),
    textContext: { ...config.textContext, newTopicShortcutDiagnostic: textNewTopicShortcutDiagnostic },
    vision: {
      model: config.vision.model,
      modelLabel: config.vision.modelLabel,
      timeoutMs: config.vision.timeoutMs,
      screenshotMaxWidth: config.vision.screenshotMaxWidth,
      hideAppBeforeCapture: config.vision.hideAppBeforeCapture,
      captureHideDelayMs: config.vision.captureHideDelayMs,
      debugEnabled: config.vision.debugEnabled,
      followUpEnabled: config.vision.followUpEnabled,
      followUpHistoryTurns: config.vision.followUpHistoryTurns,
      followUpMaxContextChars: config.vision.followUpMaxContextChars,
      voiceFollowUpEnabled: config.vision.voiceFollowUpEnabled,
      voiceFollowUpWindowSeconds: config.vision.voiceFollowUpWindowSeconds,
      voiceFollowUpShortcut: config.vision.voiceFollowUpShortcut,
      voiceFollowUpShortcutDiagnostic,
      shortcut: config.vision.shortcut,
      shortcutFallback: config.vision.shortcutFallback,
      shortcutDiagnostic
    },
    ui: config.ui,
    compactShortcut: config.compactShortcut,
    compactShortcutFallback: config.compactShortcutFallback,
    compactShortcutDiagnostic,
    stealthShortcut: config.stealthShortcut,
    missing: [...new Set(missing)]
  }
}
