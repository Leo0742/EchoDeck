import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { buildAnswerModels } from '../answerModels'
import { buildVisualConfig } from '../visualConfig'
import { initialVisualAnswerState, reduceVisualAnswerEvent } from '../visualState'
import { CompactWorkspace, compactListeningControl, compactTextCopyPayload, selectCompactTextModels } from './CompactWorkspace'
import { Toolbar } from './Toolbar'

const noop = () => undefined
const models = buildAnswerModels({})
const answers = {
  'yandex-pro': { status: 'done' as const, text: 'Latest Pro answer', firstTokenMs: 410, completeMs: 900 },
  'yandex-lite': { status: 'done' as const, text: 'Extra model must stay hidden' },
  'polza-qwen3-max': { status: 'streaming' as const, text: 'Latest Qwen answer' }
}

const renderCompact = (visualState = initialVisualAnswerState, appStatus: 'idle' | 'listening' = 'listening') => renderToStaticMarkup(<CompactWorkspace
  models={models}
  answers={answers}
  visualConfig={buildVisualConfig({})}
  visualState={visualState}
  appStatus={appStatus}
  fontSize={14}
  showVisualThumbnail
  shortcut="CommandOrControl+Shift+C"
  onExit={noop}
  onStart={noop}
  onStop={noop}
  onNewTopic={noop}
  onAskScreen={noop}
  onVoiceVisualFollowUp={noop}
  onCopy={noop}
/>)

describe('CompactWorkspace', () => {
  it('renders Start while idle and Stop while listening', () => {
    expect(renderCompact(initialVisualAnswerState, 'idle')).toContain('Start')
    expect(renderCompact(initialVisualAnswerState, 'idle')).not.toContain('>Stop<')
    expect(renderCompact(initialVisualAnswerState, 'listening')).toContain('Stop')
  })

  it('uses the exact handlers supplied by the full App for Start and Stop', () => {
    const onStart = vi.fn()
    const onStop = vi.fn()
    const idle = compactListeningControl('idle', onStart, onStop)
    const listening = compactListeningControl('listening', onStart, onStop)
    expect(idle.handler).toBe(onStart)
    expect(listening.handler).toBe(onStop)
    idle.handler()
    listening.handler()
    expect(onStart).toHaveBeenCalledOnce()
    expect(onStop).toHaveBeenCalledOnce()
  })

  it('renders only the selected three outputs and hides full workspace controls', () => {
    const html = renderCompact()
    expect(html).toContain('YandexGPT 5.1 Pro')
    expect(html).toContain('Polza Qwen3 Max')
    expect(html).toContain('Polza GPT-4o Vision')
    expect(html).toContain('Full View')
    expect(html).toContain('Cmd+Shift+C')
    expect(html).toContain('Resize after YandexGPT 5.1 Pro')
    expect(html).toContain('Resize after Polza Qwen3 Max')
    expect(html).toContain('Reset compact layout')
    expect(html).not.toContain('YandexGPT Lite')
    expect(html).not.toContain('Extra model must stay hidden')
    expect(html).not.toContain('Transcript')
    expect(html).not.toContain('Settings')
    expect(html).not.toContain('Benchmark')
    expect(html).not.toContain('Manual ask')
  })

  it('shows Ask Screen without a visual session', () => {
    expect(renderCompact()).toContain('Ask Screen')
    expect(renderCompact()).not.toContain('From speech')
  })

  it('shows the visual thumbnail, latest answer, and speech follow-up for an active session', () => {
    let state = reduceVisualAnswerEvent(initialVisualAnswerState, {
      type: 'status', status: 'sending', screenshotPreview: 'data:image/png;base64,QUJD',
      session: { id: 'visual-1', createdAt: 'now', hasScreenshot: true, turns: [] }
    }, 1000)
    state = reduceVisualAnswerEvent(state, { type: 'chunk', text: 'Latest visual answer' }, 1300)
    state = reduceVisualAnswerEvent(state, { type: 'status', status: 'complete' }, 1700)
    const html = renderCompact(state)
    expect(html).toContain('Last captured screen thumbnail')
    expect(html).toContain('Latest visual answer')
    expect(html).toContain('From speech')
    expect(html).not.toContain('Debug / payload details')
    expect(html).not.toContain('imageDataUrlPrefix')
  })

  it('maps custom labels by stable model IDs and copies the latest selected answer', () => {
    const customModels = buildAnswerModels({ ANSWER_MODEL_1_LABEL: 'Primary', ANSWER_MODEL_3_LABEL: 'Qwen Production' })
    const targets = selectCompactTextModels(customModels)
    expect(targets.map((target) => target.model?.id)).toEqual(['yandex-pro', 'polza-qwen3-max'])
    expect(compactTextCopyPayload(targets[1], answers)).toEqual({ text: 'Latest Qwen answer', label: 'Polza Qwen3 Max' })
  })

  it('shows a clear placeholder when a target model is missing', () => {
    const html = renderToStaticMarkup(<CompactWorkspace models={[]} answers={{}} visualConfig={buildVisualConfig({})} visualState={initialVisualAnswerState} appStatus="idle" fontSize={14} showVisualThumbnail shortcut="CommandOrControl+Shift+C" onExit={noop} onStart={noop} onStop={noop} onNewTopic={noop} onAskScreen={noop} onVoiceVisualFollowUp={noop} onCopy={noop} />)
    expect(html).toContain('YandexGPT 5.1 Pro is not configured.')
    expect(html).toContain('Polza Qwen3 Max is not configured.')
  })
})

describe('full toolbar Compact Mode entry', () => {
  it('renders the Compact action and shortcut in More', () => {
    const html = renderToStaticMarkup(<Toolbar
      status="idle" onStart={noop} onStop={noop} onCopy={noop} onClear={noop} onAskRecent={noop} onAskScreen={noop}
      autoAnswerEnabled onToggleAutoAnswer={noop} benchmarkMode={false} benchmarkDisabled={false} onToggleBenchmark={noop}
      windowSeconds={15} hotkey="H" visualShortcut={buildVisualConfig({})} onToggleCompact={noop}
      compactShortcut="CommandOrControl+Shift+C" compactShortcutDiagnostic={{ configuredShortcut: 'CommandOrControl+Shift+C', registeredShortcut: 'CommandOrControl+Shift+C', fallbackUsed: false }}
    />)
    expect(html).not.toContain('button-compact')
    expect(html).toContain('Compact OFF')
    expect(html).toContain('Cmd+Shift+C')
  })

  it('keeps Compact in More when the physical toolbar button is disabled', () => {
    const html = renderToStaticMarkup(<Toolbar
      status="idle" onStart={noop} onStop={noop} onCopy={noop} onClear={noop} onAskRecent={noop} onAskScreen={noop}
      autoAnswerEnabled onToggleAutoAnswer={noop} benchmarkMode={false} benchmarkDisabled={false} onToggleBenchmark={noop}
      windowSeconds={15} hotkey="H" visualShortcut={buildVisualConfig({})} onToggleCompact={noop} showCompactButton={false}
      compactShortcut="CommandOrControl+Shift+C" compactShortcutDiagnostic={{ configuredShortcut: 'CommandOrControl+Shift+C', registeredShortcut: 'CommandOrControl+Option+C', fallbackUsed: true, registrationError: 'Primary unavailable' }}
    />)
    expect(html).not.toContain('button-compact')
    expect(html).toContain('Compact OFF')
    expect(html).toContain('Cmd+Option+C')
    expect(html).toContain('Primary Compact shortcut unavailable')
  })
})
