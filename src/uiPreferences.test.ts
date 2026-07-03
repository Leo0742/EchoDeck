import { describe, expect, it } from 'vitest'
import { buildUiPreferences } from './uiPreferences'

describe('buildUiPreferences', () => {
  it('uses compact readable defaults', () => {
    expect(buildUiPreferences({})).toEqual({
      compactMode: true,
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
    const settings = buildUiPreferences({ UI_ANSWER_FONT_SIZE: '99', UI_TRANSCRIPT_FONT_SIZE: '2' })
    expect(settings.answerFontSize).toBe(22)
    expect(settings.transcriptFontSize).toBe(11)
  })
})
