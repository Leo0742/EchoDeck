import type { TextContextSafeConfig } from './types'

const positiveInt = (value: string | undefined, fallback: number) => {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

const booleanValue = (value: string | undefined, fallback: boolean) => {
  if (value === undefined) return fallback
  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase())
}

export function buildTextContextConfig(env: Record<string, string | undefined>): TextContextSafeConfig {
  return {
    enabled: booleanValue(env.TEXT_CONTEXT_ENABLED, true),
    mode: 'custom',
    maxTurns: positiveInt(env.TEXT_CONTEXT_MAX_TURNS, 999),
    maxChars: positiveInt(env.TEXT_CONTEXT_MAX_CHARS, 20000),
    autoSummary: booleanValue(env.TEXT_CONTEXT_AUTO_SUMMARY, false),
    debugEnabled: booleanValue(env.TEXT_CONTEXT_DEBUG, false),
    newTopicShortcut: env.TEXT_CONTEXT_NEW_TOPIC_SHORTCUT?.trim() || 'CommandOrControl+Shift+N'
  }
}
