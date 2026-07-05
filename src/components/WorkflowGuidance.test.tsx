import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { buildVisualConfig } from '../visualConfig'
import { LiveReadyState } from './LiveReadyState'
import { VisualReadyStrip } from './VisualReadyStrip'
import { Toolbar } from './Toolbar'

const toolbarProps = {
  status: 'idle' as const,
  onStart: vi.fn(), onStop: vi.fn(), onCopy: vi.fn(), onClear: vi.fn(), onAskRecent: vi.fn(), onAskScreen: vi.fn(),
  autoAnswerEnabled: true, onToggleAutoAnswer: vi.fn(), benchmarkMode: false, benchmarkDisabled: false, onToggleBenchmark: vi.fn(),
  windowSeconds: 15, hotkey: 'H', visualShortcut: buildVisualConfig({}), onVoiceVisualFollowUp: vi.fn()
}

describe('real workflow guidance', () => {
  it('shows compact actionable fresh-start guidance', () => {
    const html = renderToStaticMarkup(<LiveReadyState windowSeconds={15} onStart={() => undefined} onAskRecent={() => undefined} onAskScreen={() => undefined} />)
    expect(html).toContain('Start listening')
    expect(html).toContain('Live transcript and auto answers.')
    expect(html).toContain('Send recent speech manually.')
    expect(html).toContain('Answer from visible slide, code, or quiz.')
  })

  it('explains Ask Screen and visual follow-ups before capture', () => {
    const html = renderToStaticMarkup(<VisualReadyStrip shortcut="CommandOrControl+Shift+S" onAskScreen={() => undefined} />)
    expect(html).toContain('press Ask Screen or Cmd+Shift+S')
    expect(html).toContain('typed or voice follow-ups')
  })

  it('keeps visual voice follow-up visible but disabled before screenshot', () => {
    const disabled = renderToStaticMarkup(<Toolbar {...toolbarProps} voiceVisualFollowUpAvailable voiceVisualFollowUpDisabled />)
    expect(disabled).toContain('Ask visual from speech')
    expect(disabled).toContain('disabled=""')
    expect(disabled).toContain('Capture a screen first')

    const enabled = renderToStaticMarkup(<Toolbar {...toolbarProps} voiceVisualFollowUpAvailable voiceVisualFollowUpDisabled={false} />)
    expect(enabled).toContain('Ask visual from speech')
    expect(enabled).not.toContain('Capture a screen first')
  })

  it('keeps secondary actions in More without duplicating Settings', () => {
    const html = renderToStaticMarkup(<Toolbar {...toolbarProps}
      textContext={{ enabled: true, mode: 'custom', maxTurns: 999, maxChars: 20000, autoSummary: false, debugEnabled: false, newTopicShortcut: 'CommandOrControl+Shift+N' }}
      onNewTopic={() => undefined} onOpenSettings={() => undefined} onToggleContextDetails={() => undefined} onResetLayout={() => undefined}
      onToggleCompact={() => undefined} onToggleStealth={() => undefined} stealthShortcut="CommandOrControl+Shift+D"
      voiceVisualFollowUpAvailable
    />)
    const topLevel = html.slice(0, html.indexOf('<details'))
    expect(topLevel).toContain('Start')
    expect(topLevel).toContain('Stop')
    expect(topLevel).toContain('Ask last 15s')
    expect(topLevel).toContain('Ask Screen')
    expect(topLevel).toContain('Settings')
    expect(topLevel).not.toContain('New topic')
    expect(topLevel).not.toContain('Auto ON')
    expect(topLevel).not.toContain('Compact OFF')
    expect(topLevel).not.toContain('Stealth OFF')
    expect(html).toContain('Copy transcript')
    expect(html).toContain('Clear transcript')
    expect(html).toContain('Benchmark OFF')
    expect(html).toContain('New topic')
    expect(html).toContain('Ask Screen')
    expect(html).toContain('Auto ON')
    expect(html).toContain('Ask visual from speech')
    expect(html).toContain('Compact OFF')
    expect(html).toContain('Stealth OFF')
    expect(html).toContain('Context details')
    expect(html).toContain('Reset layout')
    expect((html.match(/Settings/g) ?? []).length).toBe(1)
  })
})
