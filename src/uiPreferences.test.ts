import { describe, expect, it } from 'vitest'
import { buildUiPreferences } from './uiPreferences'

describe('buildUiPreferences', () => {
  it('uses compact readable defaults', () => {
    expect(buildUiPreferences({})).toEqual({
      compactMode: true,
      compactModeEnabledDefault: false,
      compactWindowWidth: 1000,
      compactWindowHeight: 560,
      compactShowVisualThumbnail: true,
      compactFontSize: 14,
      showCompactButton: true,
      expandedVisualDefault: false,
      showTranscriptDefault: true,
      showBenchmarkButton: false,
      answerFontSize: 15,
      transcriptFontSize: 13,
      darkMode: true,
      transcriptDefaultExpanded: false,
      visualPreviewDefaultExpanded: false,
      showVisualDebugPanel: false,
      rememberLayout: true,
      questionCardDetailsDefault: false,
      showTextContextInline: false
    })
  })

  it('clamps font sizes to safe ranges', () => {
    const settings = buildUiPreferences({ UI_ANSWER_FONT_SIZE: '99', UI_TRANSCRIPT_FONT_SIZE: '2', COMPACT_WINDOW_WIDTH: '300', COMPACT_FONT_SIZE: '40' })
    expect(settings.answerFontSize).toBe(22)
    expect(settings.transcriptFontSize).toBe(11)
    expect(settings.compactWindowWidth).toBe(720)
    expect(settings.compactFontSize).toBe(22)
  })

  it('reads compact mode environment settings', () => {
    expect(buildUiPreferences({
      COMPACT_MODE_ENABLED_DEFAULT: 'true',
      COMPACT_WINDOW_WIDTH: '920',
      COMPACT_WINDOW_HEIGHT: '520',
      COMPACT_SHOW_VISUAL_THUMBNAIL: 'false',
      COMPACT_FONT_SIZE: '16'
    })).toMatchObject({
      compactModeEnabledDefault: true,
      compactWindowWidth: 920,
      compactWindowHeight: 520,
      compactShowVisualThumbnail: false,
      compactFontSize: 16
    })
  })

  it('can hide only the physical Compact toolbar button', () => {
    expect(buildUiPreferences({ UI_SHOW_COMPACT_BUTTON: 'false' }).showCompactButton).toBe(false)
  })
})
