import type { VisualSafeConfig } from './types'

export interface VisualConfig extends VisualSafeConfig {
  provider: string
  maxTokens: number
  temperature: number
  jpegQuality: number
}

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

export function buildVisualConfig(env: Record<string, string | undefined>): VisualConfig {
  return {
    provider: env.VISION_PROVIDER?.trim().toLowerCase() || 'polza',
    model: env.VISION_MODEL?.trim() || 'openai/gpt-4o',
    modelLabel: env.VISION_MODEL_LABEL?.trim() || 'Polza GPT-4o Vision',
    maxTokens: positiveInt(env.VISION_MAX_TOKENS, 220),
    temperature: numberInRange(env.VISION_TEMPERATURE, 0.2, 0, 2),
    timeoutMs: positiveInt(env.VISION_TIMEOUT_MS, 20000),
    screenshotMaxWidth: positiveInt(env.VISION_SCREENSHOT_MAX_WIDTH, 1600),
    jpegQuality: numberInRange(env.VISION_SCREENSHOT_JPEG_QUALITY, 0.85, 0.1, 1),
    hideAppBeforeCapture: booleanValue(env.VISION_HIDE_APP_BEFORE_CAPTURE, true),
    captureHideDelayMs: positiveInt(env.VISION_CAPTURE_HIDE_DELAY_MS, 200),
    debugEnabled: booleanValue(env.VISUAL_DEBUG, false),
    followUpEnabled: booleanValue(env.VISUAL_FOLLOWUP_ENABLED, true),
    followUpHistoryTurns: positiveInt(env.VISUAL_FOLLOWUP_HISTORY_TURNS, 6),
    followUpMaxContextChars: positiveInt(env.VISUAL_FOLLOWUP_MAX_CONTEXT_CHARS, 2500),
    voiceFollowUpEnabled: booleanValue(env.VISION_VOICE_FOLLOWUP_ENABLED, true),
    voiceFollowUpWindowSeconds: positiveInt(env.VISION_VOICE_FOLLOWUP_WINDOW_SECONDS, 15),
    voiceFollowUpShortcut: env.VISION_VOICE_FOLLOWUP_SHORTCUT?.trim() || 'CommandOrControl+Shift+V',
    shortcut: env.VISION_GLOBAL_SHORTCUT?.trim() || 'CommandOrControl+Shift+S',
    shortcutFallback: env.VISION_GLOBAL_SHORTCUT_FALLBACK?.trim() || 'CommandOrControl+Option+S'
  }
}
