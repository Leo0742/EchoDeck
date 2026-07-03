import { describe, expect, it } from 'vitest'
import { buildVisualConfig } from './visualConfig'

describe('visual config', () => {
  it('uses the requested GPT-4o vision defaults', () => {
    expect(buildVisualConfig({})).toMatchObject({
      provider: 'polza',
      model: 'openai/gpt-4o',
      modelLabel: 'Polza GPT-4o Vision',
      maxTokens: 220,
      temperature: 0.2,
      timeoutMs: 20000,
      screenshotMaxWidth: 1600,
      jpegQuality: 0.85,
      hideAppBeforeCapture: true,
      captureHideDelayMs: 200,
      debugEnabled: false,
      followUpEnabled: true,
      followUpHistoryTurns: 6,
      followUpMaxContextChars: 2500,
      voiceFollowUpEnabled: true,
      voiceFollowUpWindowSeconds: 15,
      voiceFollowUpShortcut: 'CommandOrControl+Shift+V',
      shortcut: 'CommandOrControl+Shift+S',
      shortcutFallback: 'CommandOrControl+Option+S'
    })
  })

  it('supports visual debug and follow-up configuration overrides', () => {
    expect(buildVisualConfig({
      VISUAL_DEBUG: 'true',
      VISUAL_FOLLOWUP_ENABLED: 'false',
      VISUAL_FOLLOWUP_HISTORY_TURNS: '4',
      VISUAL_FOLLOWUP_MAX_CONTEXT_CHARS: '1800',
      VISION_VOICE_FOLLOWUP_ENABLED: 'false',
      VISION_VOICE_FOLLOWUP_WINDOW_SECONDS: '20',
      VISION_VOICE_FOLLOWUP_SHORTCUT: 'CommandOrControl+Option+V'
    })).toMatchObject({
      debugEnabled: true,
      followUpEnabled: false,
      followUpHistoryTurns: 4,
      followUpMaxContextChars: 1800,
      voiceFollowUpEnabled: false,
      voiceFollowUpWindowSeconds: 20,
      voiceFollowUpShortcut: 'CommandOrControl+Option+V'
    })
  })

  it('allows hiding EchoDeck before explicit capture to be disabled', () => {
    expect(buildVisualConfig({
      VISION_HIDE_APP_BEFORE_CAPTURE: 'false',
      VISION_CAPTURE_HIDE_DELAY_MS: '350'
    })).toMatchObject({ hideAppBeforeCapture: false, captureHideDelayMs: 350 })
  })

  it('accepts configurable primary and fallback global shortcuts', () => {
    expect(buildVisualConfig({
      VISION_GLOBAL_SHORTCUT: 'CommandOrControl+Shift+V',
      VISION_GLOBAL_SHORTCUT_FALLBACK: 'CommandOrControl+Option+V'
    })).toMatchObject({
      shortcut: 'CommandOrControl+Shift+V',
      shortcutFallback: 'CommandOrControl+Option+V'
    })
  })
})
