import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { buildAnswerModels } from '../answerModels'
import { buildVisualConfig } from '../visualConfig'
import { initialVisualAnswerState, reduceVisualAnswerEvent } from '../visualState'
import { CompactVisualColumn } from './CompactVisualColumn'
import { TranscriptStrip } from './TranscriptStrip'
import { ResizableLiveWorkspace } from './ResizableLiveWorkspace'

const noop = () => undefined
const asyncNoop = async () => true

describe('Live Workspace v2', () => {
  it('renders three text columns plus one compact visual column by default', () => {
    const html = renderToStaticMarkup(<ResizableLiveWorkspace models={buildAnswerModels({})} answers={{}} segments={[]} partial={null} listening={false} visualConfig={buildVisualConfig({})} visualState={initialVisualAnswerState} transcriptDefaultExpanded={false} previewDefaultExpanded={false} showVisualDebug={false} rememberLayout={false} resetNonce={0} onCopyAnswer={noop} onAskScreen={noop} onCopyVisual={noop} onCancelVisual={noop} onVisualFollowUp={asyncNoop} onVoiceVisualFollowUp={noop} />)
    expect(html).toContain('YandexGPT 5.1 Pro')
    expect(html).toContain('YandexGPT Lite')
    expect(html).toContain('Polza Qwen3 Max')
    expect(html).toContain('Polza GPT-4o Vision')
    expect(html).toContain('No screenshot yet')
    expect(html).toContain('Transcript · Ready · Idle')
  })

  it('keeps transcript collapsed until expanded', () => {
    const collapsed = renderToStaticMarkup(<TranscriptStrip segments={[]} partial={null} listening={false} expanded={false} onToggle={noop} />)
    expect(collapsed).not.toContain('Live transcript</h1>')
    const expanded = renderToStaticMarkup(<TranscriptStrip segments={[]} partial={null} listening expanded onToggle={noop} />)
    expect(expanded).toContain('Live transcript</h1>')
  })

  it('hides visual debug and shows follow-up controls after screenshot', () => {
    const state = reduceVisualAnswerEvent(initialVisualAnswerState, { type: 'status', status: 'sending', screenshotPreview: 'data:image/png;base64,QUJD', session: { id: 'session', createdAt: 'now', hasScreenshot: true, turns: [] }, requestDebug: { model: 'm', modelLabel: 'Vision', timestamp: 'now', source: 'button', imageAttached: true, imageMime: 'image/png', imageDataUrlPrefix: 'data:image/png;base64', imageDataUrlLength: 100, previewPresent: true, detectedQuestion: '', recentContext: '', manualQuestion: '', textPromptChars: 10, maxTokens: 20, temperature: .2, visualSessionId: 'session', followUpEnabled: true, turnCount: 0, usingPreviousScreenshot: false, historyTurnsSent: 0, latestFollowUpQuestion: '' } })
    const hidden = renderToStaticMarkup(<CompactVisualColumn config={buildVisualConfig({})} state={state} previewDefaultExpanded={false} showDebug={false} onAskScreen={noop} onCopy={noop} onCancel={noop} onFollowUp={asyncNoop} onVoiceFollowUp={noop} />)
    expect(hidden).toContain('Visual follow-up question')
    expect(hidden).toContain('From speech')
    expect(hidden).not.toContain('Debug / payload details')
    expect(hidden).not.toContain('Expanded screen preview')
    const debug = renderToStaticMarkup(<CompactVisualColumn config={buildVisualConfig({ VISUAL_DEBUG: 'true' })} state={state} previewDefaultExpanded={false} showDebug onAskScreen={noop} onCopy={noop} onCancel={noop} onFollowUp={asyncNoop} onVoiceFollowUp={noop} />)
    expect(debug).toContain('Debug / payload details')
  })
})
