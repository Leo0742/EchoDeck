import { describe, expect, it } from 'vitest'
import { buildTextContextConfig } from './textContextConfig'

describe('text context config', () => {
  it('uses safe bounded defaults', () => {
    expect(buildTextContextConfig({})).toEqual({
      enabled: true,
      mode: 'custom',
      maxTurns: 999,
      maxChars: 20000,
      autoSummary: false,
      debugEnabled: false,
      newTopicShortcut: 'CommandOrControl+Shift+N'
    })
  })

  it('supports disabling context and debug configuration', () => {
    expect(buildTextContextConfig({
      TEXT_CONTEXT_ENABLED: 'false',
      TEXT_CONTEXT_MAX_TURNS: '4',
      TEXT_CONTEXT_MAX_CHARS: '900',
      TEXT_CONTEXT_AUTO_SUMMARY: 'true',
      TEXT_CONTEXT_DEBUG: 'true',
      TEXT_CONTEXT_NEW_TOPIC_SHORTCUT: 'CommandOrControl+Option+N'
    })).toMatchObject({ enabled: false, mode: 'custom', maxTurns: 4, maxChars: 900, autoSummary: true, debugEnabled: true, newTopicShortcut: 'CommandOrControl+Option+N' })
  })
})
