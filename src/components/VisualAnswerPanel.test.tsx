import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { SCREEN_PERMISSION_ERROR } from '../../electron/screenCaptureMessages'
import { buildVisualConfig } from '../visualConfig'
import { beginVisualAnswerRequest, beginVisualFollowUpRequest, initialVisualAnswerState, reduceVisualAnswerEvent } from '../visualState'
import { Toolbar } from './Toolbar'
import { CompactVisualColumn, VisualEmptyState } from './CompactVisualColumn'
import { createVisualAnswerCopyHandler, latestVisualAnswer, scrollVisualConversationToEnd, visualSessionLabel, VisualAnswerPanel } from './VisualAnswerPanel'

const noop = () => undefined

function findElement(node: ReactNode, predicate: (element: ReactElement) => boolean): ReactElement | undefined {
  if (!isValidElement(node)) return undefined
  if (predicate(node)) return node
  let match: ReactElement | undefined
  Children.forEach((node.props as { children?: ReactNode }).children, (child) => {
    match ??= findElement(child, predicate)
  })
  return match
}

const visualConfig = buildVisualConfig({})

describe('Visual Answer UI', () => {
  it('labels screenshot and reuse states clearly', () => {
    expect(visualSessionLabel({ hasScreenshot: false, status: 'idle' })).toBe('No screenshot yet')
    expect(visualSessionLabel({ hasScreenshot: true, status: 'complete', sessionId: 'session' })).toBe('Visual session active')
    expect(visualSessionLabel({ hasScreenshot: true, status: 'sending', operation: 'follow-up', sessionId: 'session' })).toBe('Reusing screenshot for follow-up')
  })
  it('renders the Ask Screen toolbar button and shortcut', () => {
    const html = renderToStaticMarkup(<Toolbar
      status="idle"
      onStart={noop}
      onStop={noop}
      onCopy={noop}
      onClear={noop}
      onAskRecent={noop}
      onAskScreen={noop}
      autoAnswerEnabled
      onToggleAutoAnswer={noop}
      benchmarkMode={false}
      benchmarkDisabled={false}
      onToggleBenchmark={noop}
      windowSeconds={15}
      hotkey="H"
      visualShortcut={visualConfig}
    />)
    expect(html).toContain('Ask Screen')
    expect(html).toContain('⌘⇧S')
  })

  it('uses the same callback for the Ask Screen toolbar button', () => {
    const onAskScreen = vi.fn()
    const tree = Toolbar({
      status: 'idle', onStart: noop, onStop: noop, onCopy: noop, onClear: noop,
      onAskRecent: noop, onAskScreen, autoAnswerEnabled: true, onToggleAutoAnswer: noop,
      benchmarkMode: false, benchmarkDisabled: false, onToggleBenchmark: noop,
      windowSeconds: 15, hotkey: 'H', visualShortcut: visualConfig
    })
    const button = findElement(tree, (element) => element.type === 'button' && String((element.props as { className?: string }).className).includes('button-visual'))
    ;(button?.props as { onClick?: () => void }).onClick?.()
    expect(onAskScreen).toHaveBeenCalledOnce()
  })

  it('uses the same callback for the Visual empty-state button', () => {
    const onAskScreen = vi.fn()
    const tree = VisualEmptyState({ state: initialVisualAnswerState, onAskScreen })
    const button = findElement(tree, (element) => element.type === 'button')
    expect((button?.props as { disabled?: boolean }).disabled).not.toBe(true)
    ;(button?.props as { onClick?: () => void }).onClick?.()
    expect(onAskScreen).toHaveBeenCalledOnce()
  })

  it('disables Ask Screen only while a visual request is running', () => {
    const idleToolbar = renderToStaticMarkup(<Toolbar
      status="idle" onStart={noop} onStop={noop} onCopy={noop} onClear={noop} onAskRecent={noop} onAskScreen={noop}
      autoAnswerEnabled onToggleAutoAnswer={noop} benchmarkMode={false} benchmarkDisabled={false} onToggleBenchmark={noop}
      windowSeconds={15} hotkey="H" visualShortcut={visualConfig}
    />)
    const busyToolbar = renderToStaticMarkup(<Toolbar
      status="idle" onStart={noop} onStop={noop} onCopy={noop} onClear={noop} onAskRecent={noop} onAskScreen={noop}
      askScreenDisabled autoAnswerEnabled onToggleAutoAnswer={noop} benchmarkMode={false} benchmarkDisabled={false} onToggleBenchmark={noop}
      windowSeconds={15} hotkey="H" visualShortcut={visualConfig}
    />)
    expect(idleToolbar).toMatch(/class="button button-visual"[^>]*title="Capture/)
    expect(busyToolbar).toMatch(/class="button button-visual"[^>]*disabled=""/)

    const busyState = beginVisualAnswerRequest(1000)
    const busyEmpty = renderToStaticMarkup(<VisualEmptyState state={busyState} onAskScreen={noop} />)
    expect(busyEmpty).toContain('Capturing screen…')
    expect(busyEmpty).toMatch(/<button[^>]*disabled=""/)
  })

  it('projects capture and failure state into CompactVisualColumn before a preview exists', () => {
    const shared = {
      config: visualConfig, previewDefaultExpanded: false, showDebug: false,
      onAskScreen: noop, onCopy: noop, onCancel: noop,
      onFollowUp: async () => true, onVoiceFollowUp: noop
    }
    const capturing = renderToStaticMarkup(<CompactVisualColumn {...shared} state={beginVisualAnswerRequest(1000)} />)
    expect(capturing).toContain('Capturing screen…')
    expect(capturing).not.toContain('<strong>No screenshot yet</strong>')

    const failed = reduceVisualAnswerEvent(beginVisualAnswerRequest(1000), {
      type: 'error', kind: 'capture', message: 'Ask Screen was triggered, but no capture response was received.'
    }, 3000)
    const failedHtml = renderToStaticMarkup(<CompactVisualColumn {...shared} state={failed} />)
    expect(failedHtml).toContain('Ask Screen failed')
    expect(failedHtml).toContain('no capture response was received')
    expect(failedHtml).toContain('Try again')
  })

  it('renders fallback and unavailable global shortcut states', () => {
    const fallback = renderToStaticMarkup(<Toolbar
      status="idle" onStart={noop} onStop={noop} onCopy={noop} onClear={noop} onAskRecent={noop} onAskScreen={noop}
      autoAnswerEnabled onToggleAutoAnswer={noop} benchmarkMode={false} benchmarkDisabled={false} onToggleBenchmark={noop}
      windowSeconds={15} hotkey="H"
      visualShortcut={{ ...visualConfig, shortcutDiagnostic: { configuredShortcut: visualConfig.shortcut, registeredShortcut: visualConfig.shortcutFallback, fallbackUsed: true } }}
    />)
    expect(fallback).toContain('⌘⌥S')

    const unavailable = renderToStaticMarkup(<Toolbar
      status="idle" onStart={noop} onStop={noop} onCopy={noop} onClear={noop} onAskRecent={noop} onAskScreen={noop}
      autoAnswerEnabled onToggleAutoAnswer={noop} benchmarkMode={false} benchmarkDisabled={false} onToggleBenchmark={noop}
      windowSeconds={15} hotkey="H"
      visualShortcut={{ ...visualConfig, shortcutDiagnostic: { configuredShortcut: visualConfig.shortcut, registeredShortcut: '', fallbackUsed: false, registrationError: 'both unavailable' } }}
    />)
    expect(unavailable).toContain('Global Ask Screen shortcut unavailable')
  })

  it('renders streamed visual output, preview, context and copy control', () => {
    let state = beginVisualAnswerRequest(1000)
    state = reduceVisualAnswerEvent(state, {
      type: 'status',
      status: 'sending',
      screenshotPreview: 'data:image/jpeg;base64,QUJDRA==',
      context: { detectedQuestion: 'Explain this chart', recentContext: 'Revenue rose', manualQuestion: '', capturedAt: 1100 }
    }, 1100)
    state = reduceVisualAnswerEvent(state, { type: 'chunk', text: 'Revenue is accelerating.' }, 1300)

    const html = renderToStaticMarkup(<VisualAnswerPanel config={buildVisualConfig({})} state={state} onCopy={noop} onCancel={noop} onOpenScreenRecordingSettings={noop} />)
    expect(html).toContain('Polza GPT-4o Vision')
    expect(html).toContain('Revenue is accelerating.')
    expect(html).toContain('src="data:image/jpeg;base64,QUJDRA=="')
    expect(html).toContain('alt="Last captured screen preview"')
    expect(html).toContain('Explain this chart')
    expect(html).toContain('Copy answer')
  })

  it('normalizes raw base64 and clearly rejects an invalid preview', () => {
    const rawPreview = reduceVisualAnswerEvent(beginVisualAnswerRequest(1000), {
      type: 'status', status: 'sending', screenshotPreview: 'QUJDRA=='
    }, 1100)
    const rawHtml = renderToStaticMarkup(<VisualAnswerPanel config={visualConfig} state={rawPreview} onCopy={noop} onCancel={noop} onOpenScreenRecordingSettings={noop} />)
    expect(rawHtml).toContain('src="data:image/jpeg;base64,QUJDRA=="')

    const invalidPreview = reduceVisualAnswerEvent(beginVisualAnswerRequest(1000), {
      type: 'status', status: 'sending', screenshotPreview: 'not a valid image source'
    }, 1100)
    const invalidHtml = renderToStaticMarkup(<VisualAnswerPanel config={visualConfig} state={invalidPreview} onCopy={noop} onCancel={noop} onOpenScreenRecordingSettings={noop} />)
    expect(invalidHtml).toContain('Preview unavailable')
    expect(invalidHtml).not.toContain('alt="Last captured screen preview"')
  })

  it('preserves the full scrollable answer and copies all of it', () => {
    const fullAnswer = `Correct option: B.\n${'Detailed explanation. '.repeat(40)}`
    const state = reduceVisualAnswerEvent(beginVisualAnswerRequest(1000), { type: 'chunk', text: fullAnswer }, 1200)
    const html = renderToStaticMarkup(<VisualAnswerPanel config={visualConfig} state={state} onCopy={noop} onCancel={noop} onOpenScreenRecordingSettings={noop} />)
    expect(html).toContain('Correct option: B.')
    expect(html).toContain('Detailed explanation.')
    expect(html).toContain('style="overflow-y:auto"')

    const onCopy = vi.fn()
    createVisualAnswerCopyHandler(fullAnswer, onCopy)()
    expect(onCopy).toHaveBeenCalledWith(fullAnswer)
  })

  it('renders expanded mode and auto-scrolls to the newest visual turn', () => {
    const html = renderToStaticMarkup(<VisualAnswerPanel
      config={visualConfig}
      state={initialVisualAnswerState}
      onCopy={noop}
      onCancel={noop}
      onOpenScreenRecordingSettings={noop}
      defaultExpanded
    />)
    expect(html).toContain('visual-answer-panel visual-answer-expanded')
    expect(html).toContain('Compact Visual')

    const scrollBox = { scrollTop: 0, scrollHeight: 912 }
    scrollVisualConversationToEnd(scrollBox as HTMLElement)
    expect(scrollBox.scrollTop).toBe(912)
  })

  it('renders the safe payload debug summary inside collapsed Last visual context', () => {
    const privateBase64 = 'FULL_PRIVATE_BASE64_MUST_NOT_RENDER'
    let state = reduceVisualAnswerEvent(beginVisualAnswerRequest(1000), {
      type: 'status',
      status: 'sending',
      context: { detectedQuestion: 'Which option is correct?', recentContext: 'Question about fonts.', manualQuestion: 'List marked answers.', capturedAt: 1100 },
      requestDebug: {
        model: 'openai/gpt-4o',
        modelLabel: 'Polza GPT-4o Vision',
        timestamp: '2026-07-02T09:00:00.000Z',
        source: 'global-shortcut',
        imageAttached: true,
        imageMime: 'image/jpeg',
        imageDataUrlPrefix: 'data:image/jpeg;base64',
        imageDataUrlLength: 123456,
        previewPresent: true,
        detectedQuestion: 'Which option is correct?',
        recentContext: 'Question about fonts.',
        manualQuestion: 'List marked answers.',
        textPromptChars: 340,
        maxTokens: 220,
        temperature: 0.2,
        visualSessionId: 'visual-session-1',
        followUpEnabled: true,
        turnCount: 2,
        usingPreviousScreenshot: false,
        historyTurnsSent: 0,
        latestFollowUpQuestion: ''
      }
    }, 1100)
    state = reduceVisualAnswerEvent(state, { type: 'chunk', text: 'Options B and D.' }, 1200)

    const html = renderToStaticMarkup(<VisualAnswerPanel config={{ ...visualConfig, debugEnabled: true }} state={state} onCopy={noop} onCancel={noop} onOpenScreenRecordingSettings={noop} />)
    expect(html).toContain('<summary>Last visual context')
    expect(html).not.toContain('<details class="visual-context" open=""')
    expect(html).toContain('Visual debug enabled — safe summary only. Image base64 is hidden.')
    expect(html).toContain('imageAttached')
    expect(html).toContain('data:image/jpeg;base64')
    expect(html).toContain('Which option is correct?')
    expect(html).toContain('Question about fonts.')
    expect(html).toContain('List marked answers.')
    expect(html).not.toContain(privateBase64)

    const onCopy = vi.fn()
    createVisualAnswerCopyHandler(state.text, onCopy)()
    expect(onCopy).toHaveBeenCalledWith('Options B and D.')
  })

  it('hides safe and shortcut debug details when VISUAL_DEBUG is false', () => {
    const state = reduceVisualAnswerEvent(beginVisualAnswerRequest(1000), {
      type: 'status', status: 'complete',
      context: { detectedQuestion: 'Explain this.', recentContext: 'Private context.', manualQuestion: '', capturedAt: 1100 },
      requestDebug: {
        model: 'openai/gpt-4o', modelLabel: 'Polza GPT-4o Vision', timestamp: '2026-07-02T09:00:00.000Z', source: 'button',
        imageAttached: true, imageMime: 'image/jpeg', imageDataUrlPrefix: 'data:image/jpeg;base64', imageDataUrlLength: 999,
        previewPresent: true, detectedQuestion: 'Explain this.', recentContext: 'Private context.', manualQuestion: '', textPromptChars: 200,
        maxTokens: 220, temperature: 0.2, visualSessionId: 'session-private', followUpEnabled: true, turnCount: 2,
        usingPreviousScreenshot: false, historyTurnsSent: 0, latestFollowUpQuestion: ''
      }
    }, 1200)
    const html = renderToStaticMarkup(<VisualAnswerPanel config={{ ...visualConfig, debugEnabled: false }} state={state} onCopy={noop} onCancel={noop} onOpenScreenRecordingSettings={noop} />)
    expect(html).not.toContain('Visual debug enabled')
    expect(html).not.toContain('imageAttached')
    expect(html).not.toContain('Global shortcut debug')
    expect(html).not.toContain('data:image/jpeg;base64')
    expect(html).toContain('Ask Screen button')
  })

  it('enables follow-up only after a screenshot and disables it while streaming', () => {
    const beforeHtml = renderToStaticMarkup(<VisualAnswerPanel config={visualConfig} state={beginVisualAnswerRequest(1000)} onCopy={noop} onCancel={noop} onOpenScreenRecordingSettings={noop} />)
    expect(beforeHtml).toContain('Capture a screen first.')
    expect(beforeHtml).toMatch(/<textarea[^>]*disabled=""[^>]*aria-label="Visual follow-up question"/)

    let completeState = reduceVisualAnswerEvent(beginVisualAnswerRequest(1000), {
      type: 'status', status: 'complete', operation: 'initial',
      session: {
        id: 'session-1', createdAt: '2026-07-02T10:00:00.000Z', hasScreenshot: true,
        turns: [
          { id: 'user-1', role: 'user', text: 'Explain the diagram.', timestamp: '2026-07-02T10:00:00.000Z' },
          { id: 'assistant-1', role: 'assistant', text: 'It shows a queue.', timestamp: '2026-07-02T10:00:01.000Z' }
        ]
      }
    }, 1500)
    const completeHtml = renderToStaticMarkup(<VisualAnswerPanel config={visualConfig} state={completeState} onCopy={noop} onCancel={noop} onOpenScreenRecordingSettings={noop} />)
    expect(completeHtml).toContain('Visual conversation')
    expect(completeHtml).toContain('It shows a queue.')
    expect(completeHtml).not.toMatch(/<textarea[^>]*disabled=""[^>]*aria-label="Visual follow-up question"/)

    completeState = beginVisualFollowUpRequest(completeState, 2000)
    completeState = reduceVisualAnswerEvent(completeState, {
      type: 'status', status: 'sending', operation: 'follow-up',
      session: {
        id: 'session-1', createdAt: '2026-07-02T10:00:00.000Z', hasScreenshot: true,
        turns: [
          ...completeState.turns,
          { id: 'user-2', role: 'user', text: 'Explain it simply.', timestamp: '2026-07-02T10:00:02.000Z' },
          { id: 'assistant-2', role: 'assistant', text: '', timestamp: '2026-07-02T10:00:02.000Z' }
        ]
      }
    }, 2100)
    const streamingHtml = renderToStaticMarkup(<VisualAnswerPanel config={visualConfig} state={completeState} onCopy={noop} onCancel={noop} onOpenScreenRecordingSettings={noop} />)
    expect(streamingHtml).toContain('Explain it simply.')
    expect(streamingHtml).toContain('Wait for the current visual answer.')
    expect(streamingHtml).toMatch(/<textarea[^>]*disabled=""[^>]*aria-label="Visual follow-up question"/)

    completeState = reduceVisualAnswerEvent(completeState, { type: 'chunk', text: 'A simple streamed answer.', turnId: 'assistant-2' }, 2200)
    expect(completeState.turns.find((turn) => turn.id === 'assistant-2')?.text).toBe('A simple streamed answer.')
    const answerHtml = renderToStaticMarkup(<VisualAnswerPanel config={visualConfig} state={completeState} onCopy={noop} onCancel={noop} onOpenScreenRecordingSettings={noop} />)
    expect(answerHtml).toContain('A simple streamed answer.')
  })

  it('enables voice follow-up after capture and labels its turn as You (voice)', () => {
    const beforeHtml = renderToStaticMarkup(<VisualAnswerPanel
      config={visualConfig}
      state={initialVisualAnswerState}
      onCopy={noop}
      onCancel={noop}
      onOpenScreenRecordingSettings={noop}
      voiceFollowUpAvailable
    />)
    expect(beforeHtml).toMatch(/<button[^>]*visual-voice-follow-up-button[^>]*disabled=""/)

    const state = reduceVisualAnswerEvent(beginVisualAnswerRequest(1000), {
      type: 'status', status: 'complete', operation: 'follow-up',
      session: {
        id: 'session-voice', createdAt: '2026-07-02T10:00:00.000Z', hasScreenshot: true,
        turns: [
          { id: 'assistant-1', role: 'assistant', text: 'First answer.', timestamp: '2026-07-02T10:00:01.000Z' },
          { id: 'voice-1', role: 'user', source: 'voice', text: 'Explain the arrow.', timestamp: '2026-07-02T10:00:02.000Z' },
          { id: 'assistant-2', role: 'assistant', text: 'The arrow shows data flow.', timestamp: '2026-07-02T10:00:03.000Z' }
        ]
      }
    }, 1500)
    const html = renderToStaticMarkup(<VisualAnswerPanel
      config={visualConfig}
      state={state}
      onCopy={noop}
      onCancel={noop}
      onOpenScreenRecordingSettings={noop}
      voiceFollowUpAvailable
    />)
    expect(html).toContain('You (voice)')
    expect(html).toContain('The arrow shows data flow.')
    expect(html).toContain('Ask visual from speech')
    expect(html).not.toMatch(/<button[^>]*visual-voice-follow-up-button[^>]*disabled=""/)
    expect(latestVisualAnswer(state)).toBe('The arrow shows data flow.')
  })

  it('shows missing recent speech while retaining the current screenshot', () => {
    const state = reduceVisualAnswerEvent(beginVisualAnswerRequest(1000), {
      type: 'status', status: 'complete',
      session: { id: 'session-1', createdAt: '2026-07-02T10:00:00.000Z', hasScreenshot: true, turns: [] }
    }, 1200)
    const html = renderToStaticMarkup(<VisualAnswerPanel config={visualConfig} state={state} onCopy={noop} onCancel={noop} onOpenScreenRecordingSettings={noop} />)
    expect(html).toContain('No recent speech question detected.')
  })

  it('hides follow-up chat when VISUAL_FOLLOWUP_ENABLED is false', () => {
    const html = renderToStaticMarkup(<VisualAnswerPanel config={{ ...visualConfig, followUpEnabled: false }} state={initialVisualAnswerState} onCopy={noop} onCancel={noop} onOpenScreenRecordingSettings={noop} />)
    expect(html).not.toContain('Ask a follow-up about this screenshot')
    expect(html).not.toContain('Ask follow-up')
  })

  it('shows the exact Screen Recording permission error', () => {
    const state = reduceVisualAnswerEvent(beginVisualAnswerRequest(1000), {
      type: 'error',
      kind: 'permission',
      message: SCREEN_PERMISSION_ERROR,
      diagnostic: {
        ok: false,
        permissionStatus: 'denied',
        sourceCount: 0,
        hasUsableThumbnail: false,
        appName: 'EchoDeck',
        execPathBaseName: 'Electron',
        error: 'capture unavailable'
      }
    }, 1200)
    const html = renderToStaticMarkup(<VisualAnswerPanel config={{ ...buildVisualConfig({}), debugEnabled: true }} state={state} onCopy={noop} onCancel={noop} onOpenScreenRecordingSettings={noop} />)
    expect(html).toContain('Screen Recording permission is required.')
    expect(html).toContain('Privacy &amp; Security')
    expect(html).toContain('enable EchoDeck.')
    expect(html).toContain('Electron and/or Terminal')
    expect(html).toContain('Open Screen Recording Settings')
    expect(html).toContain('Screen capture debug')
    expect(html).toContain('Electron')
    expect(html).toContain('capture unavailable')
  })

  it('renders timeout as a distinct visual status', () => {
    const state = reduceVisualAnswerEvent(beginVisualAnswerRequest(1000), {
      type: 'error', kind: 'timeout', message: 'Timed out waiting for the first visual answer token'
    }, 21000)
    const html = renderToStaticMarkup(<VisualAnswerPanel config={buildVisualConfig({})} state={state} onCopy={noop} onCancel={noop} onOpenScreenRecordingSettings={noop} />)
    expect(html).toContain('Timeout')
    expect(html).toContain('Timed out waiting for the first visual answer token')
  })
})
