import type { UiPreferences } from './types'

const bool = (value: string | undefined, fallback: boolean) => value === undefined
  ? fallback
  : ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase())

const size = (value: string | undefined, fallback: number, min: number, max: number) => {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback
}

export function buildUiPreferences(env: Record<string, string | undefined>): UiPreferences {
  return {
    compactMode: bool(env.UI_COMPACT_MODE, true),
    compactModeEnabledDefault: bool(env.COMPACT_MODE_ENABLED_DEFAULT, false),
    compactWindowWidth: size(env.COMPACT_WINDOW_WIDTH, 1000, 720, 2560),
    compactWindowHeight: size(env.COMPACT_WINDOW_HEIGHT, 560, 420, 1600),
    compactShowVisualThumbnail: bool(env.COMPACT_SHOW_VISUAL_THUMBNAIL, true),
    compactFontSize: size(env.COMPACT_FONT_SIZE, 14, 12, 22),
    showCompactButton: bool(env.UI_SHOW_COMPACT_BUTTON, true),
    expandedVisualDefault: bool(env.UI_EXPANDED_VISUAL_DEFAULT, false),
    showTranscriptDefault: bool(env.UI_SHOW_TRANSCRIPT_DEFAULT, true),
    showBenchmarkButton: bool(env.UI_SHOW_BENCHMARK_BUTTON, false),
    answerFontSize: size(env.UI_ANSWER_FONT_SIZE, 15, 12, 22),
    transcriptFontSize: size(env.UI_TRANSCRIPT_FONT_SIZE, 13, 11, 20),
    darkMode: bool(env.UI_DARK_MODE, true),
    transcriptDefaultExpanded: bool(env.UI_TRANSCRIPT_DEFAULT_EXPANDED, false),
    visualPreviewDefaultExpanded: bool(env.UI_VISUAL_PREVIEW_DEFAULT_EXPANDED, false),
    showVisualDebugPanel: bool(env.UI_SHOW_VISUAL_DEBUG_PANEL, false),
    rememberLayout: bool(env.UI_REMEMBER_LAYOUT, true),
    questionCardDetailsDefault: bool(env.UI_QUESTION_CARD_DETAILS_DEFAULT, false),
    showTextContextInline: bool(env.UI_SHOW_TEXT_CONTEXT_INLINE, false)
  }
}
