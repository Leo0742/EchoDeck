import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { buildTextContextConfig } from '../textContextConfig'
import { TextContextPanel } from './TextContextPanel'
import { Toolbar } from './Toolbar'
import { buildVisualConfig } from '../visualConfig'

const snapshot = {
  enabled: true,
  session: {
    id: 'text-session-1', createdAt: '2026-07-02T10:00:00.000Z', updatedAt: '2026-07-02T10:01:00.000Z',
    topicTitle: 'Dependency injection',
    turns: [
      { id: '1', role: 'user' as const, text: 'Explain dependency injection.', timestamp: '2026-07-02T10:00:00.000Z' },
      { id: '2', role: 'assistant' as const, text: 'It supplies dependencies externally.', modelLabel: 'YandexGPT 5.1 Pro', timestamp: '2026-07-02T10:01:00.000Z' }
    ]
  },
  compactContext: 'Topic: Dependency injection\n\nUser: Explain dependency injection.\n\nAssistant: It supplies dependencies externally.',
  turnCount: 2,
  charCount: 116
}

describe('TextContextPanel', () => {
  it('renders the compact status indicator', () => {
    const html = renderToStaticMarkup(<TextContextPanel config={buildTextContextConfig({})} snapshot={snapshot} />)
    expect(html).toContain('Text context: ON')
    expect(html).toContain('Mode: custom')
    expect(html).toContain('Topic: Dependency injection')
    expect(html).toContain('Turns: 2 / 999')
    expect(html).toContain('Chars: 116 / 20000')
    expect(html).toContain('Using current topic context')
  })

  it('shows safe context only when TEXT_CONTEXT_DEBUG is true', () => {
    const hidden = renderToStaticMarkup(<TextContextPanel config={buildTextContextConfig({})} snapshot={snapshot} />)
    expect(hidden).not.toContain('Show text context')
    expect(hidden).not.toContain('It supplies dependencies externally.')

    const visible = renderToStaticMarkup(<TextContextPanel config={buildTextContextConfig({ TEXT_CONTEXT_DEBUG: 'true' })} snapshot={snapshot} />)
    expect(visible).toContain('Show text context')
    expect(visible).toContain('It supplies dependencies externally.')
    expect(visible).not.toContain('API-Key')
  })

  it('renders the New topic toolbar action and shortcut', () => {
    const noop = () => undefined
    const html = renderToStaticMarkup(<Toolbar
      status="idle" onStart={noop} onStop={noop} onCopy={noop} onClear={noop} onNewTopic={noop}
      onAskRecent={noop} onAskScreen={noop} autoAnswerEnabled onToggleAutoAnswer={noop}
      benchmarkMode={false} benchmarkDisabled={false} onToggleBenchmark={noop}
      windowSeconds={15} hotkey="H" visualShortcut={buildVisualConfig({})} textContext={buildTextContextConfig({})}
    />)
    expect(html).toContain('New topic')
    expect(html).toContain('⌘⇧N')
  })
})
