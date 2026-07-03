import { useEffect, useRef, useState } from 'react'
import { Check, Copy, ExternalLink, Eye, LoaderCircle, Maximize2, Mic, Minimize2, Send, Square } from 'lucide-react'
import type { VisualSafeConfig, VisualStatus } from '../types'
import type { VisualAnswerState } from '../visualState'
import { normalizePreviewDataUrl } from '../previewDataUrl'
import { formatVisualShortcut } from '../visualShortcut'

interface VisualAnswerPanelProps {
  config: VisualSafeConfig
  state: VisualAnswerState
  onCopy: (fullAnswer: string) => void
  onCancel: () => void
  onFollowUp?: (question: string) => Promise<boolean>
  onVoiceFollowUp?: () => void
  voiceFollowUpAvailable?: boolean
  defaultExpanded?: boolean
  showVoiceAction?: boolean
  autoExpandOnCapture?: boolean
  onOpenScreenRecordingSettings: () => void
}

const statusLabel: Record<VisualStatus, string> = {
  idle: 'Idle', capturing: 'Capturing', sending: 'Sending', streaming: 'Streaming', complete: 'Complete', error: 'Error'
}
const latency = (milliseconds: number) => `${(milliseconds / 1000).toFixed(1)}s`
const formatTime = (timestamp: number) => new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
export const createVisualAnswerCopyHandler = (fullAnswer: string, onCopy: (fullAnswer: string) => void) => () => onCopy(fullAnswer)
export const latestVisualAnswer = (state: VisualAnswerState) => state.text || [...state.turns].reverse().find((turn) => turn.role === 'assistant' && turn.text)?.text || ''
export const scrollVisualConversationToEnd = (element: Pick<HTMLElement, 'scrollTop' | 'scrollHeight'> | null) => {
  if (element) element.scrollTop = element.scrollHeight
}
export const visualSessionLabel = (state: Pick<VisualAnswerState, 'hasScreenshot' | 'operation' | 'status' | 'sessionId'>) => {
  const busy = state.status === 'capturing' || state.status === 'sending' || state.status === 'streaming'
  if (state.operation === 'follow-up' && busy) return 'Reusing screenshot for follow-up'
  if (state.status === 'capturing') return 'Capturing screen…'
  if (state.status === 'sending') return 'Sending screenshot…'
  if (state.status === 'streaming') return 'Streaming visual answer…'
  if (state.status === 'error') return 'Ask Screen failed'
  if (!state.hasScreenshot) return 'No screenshot yet'
  return state.sessionId ? 'Visual session active' : 'Screenshot captured'
}

export function VisualAnswerPanel({
  config,
  state,
  onCopy,
  onCancel,
  onFollowUp = async () => false,
  onVoiceFollowUp = () => undefined,
  voiceFollowUpAvailable = false,
  defaultExpanded = false,
  showVoiceAction = true,
  autoExpandOnCapture = true,
  onOpenScreenRecordingSettings
}: VisualAnswerPanelProps) {
  const busy = state.status === 'capturing' || state.status === 'sending' || state.status === 'streaming'
  const context = state.lastContext
  const requestDebug = state.requestDebug
  const previewDataUrl = normalizePreviewDataUrl(state.screenshotPreview)
  const [failedPreview, setFailedPreview] = useState<string>()
  const [followUpQuestion, setFollowUpQuestion] = useState('')
  const [expanded, setExpanded] = useState(defaultExpanded)
  const conversationRef = useRef<HTMLDivElement>(null)
  const previewFailed = previewDataUrl !== undefined && failedPreview === previewDataUrl
  const hasAvailableSession = state.hasScreenshot && !busy
  const canFollowUp = config.followUpEnabled && hasAvailableSession
  const canVoiceFollowUp = config.voiceFollowUpEnabled && hasAvailableSession && voiceFollowUpAvailable
  const fullLatestAnswer = latestVisualAnswer(state)
  useEffect(() => {
    scrollVisualConversationToEnd(conversationRef.current)
  }, [state.turns, state.status])
  useEffect(() => {
    if (autoExpandOnCapture && state.hasScreenshot && state.operation === 'initial') setExpanded(true)
  }, [autoExpandOnCapture, state.hasScreenshot, state.operation])
  const sessionLabel = visualSessionLabel(state)
  const submitFollowUp = async () => {
    const question = followUpQuestion.trim()
    if (!question || !canFollowUp) return
    if (await onFollowUp(question)) setFollowUpQuestion('')
  }
  return (
    <section className={`visual-answer-panel${expanded ? ' visual-answer-expanded' : ''}`} aria-label="Visual Answer">
      <header className="visual-answer-heading">
        <div><Eye size={14} /><span className="section-index">VISUAL</span><h2>{config.modelLabel}</h2><span className="visual-session-label">{sessionLabel}</span></div>
        <div className="visual-answer-actions">
          <span className={`visual-status visual-status-${state.status}`}>
            {busy ? <LoaderCircle size={12} className="spinner" /> : state.status === 'complete' ? <Check size={12} /> : <span className="mini-dot" />}
            {state.errorKind === 'timeout' ? 'Timeout' : statusLabel[state.status]}
          </span>
          {state.firstTokenMs !== undefined ? <span className="visual-latency">first {latency(state.firstTokenMs)}</span> : null}
          {state.completeMs !== undefined ? <span className="visual-latency">complete {latency(state.completeMs)}</span> : null}
          {busy ? <button className="copy-answer" onClick={onCancel}><Square size={12} /> Cancel</button> : null}
          <button className="copy-answer" onClick={() => setExpanded((current) => !current)} aria-expanded={expanded}>
            {expanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />} {expanded ? 'Compact Visual' : 'Expand Visual'}
          </button>
          <button className="copy-answer" onClick={createVisualAnswerCopyHandler(fullLatestAnswer, onCopy)} disabled={!fullLatestAnswer}><Copy size={13} /> Copy answer</button>
        </div>
      </header>
      <div className="visual-answer-content">
        <div className="visual-preview">
          {previewDataUrl && !previewFailed
            ? <img src={previewDataUrl} alt="Last captured screen preview" onError={() => setFailedPreview(previewDataUrl)} />
            : state.screenshotPreview
              ? <div className="visual-preview-placeholder visual-preview-error"><Eye size={22} /><span>Preview unavailable</span></div>
              : <div className="visual-preview-placeholder"><Eye size={22} /><span>Press Ask Screen to capture once</span></div>}
        </div>
        <div className="visual-answer-text" aria-live="polite" ref={conversationRef} style={{ overflowY: 'auto' }}>
          {state.error ? (
            <div className="visual-error-block">
              <p className="answer-error">{state.error}</p>
              {state.errorKind === 'permission' ? (
                <button className="button visual-settings-button" onClick={onOpenScreenRecordingSettings}>
                  <ExternalLink size={13} /> Open Screen Recording Settings
                </button>
              ) : null}
              {config.debugEnabled && state.captureDiagnostic ? (
                <details className="visual-debug-details">
                  <summary>Screen capture debug</summary>
                  <dl>
                    <dt>App name</dt><dd>{state.captureDiagnostic.appName}</dd>
                    <dt>Executable</dt><dd>{state.captureDiagnostic.execPathBaseName}</dd>
                    <dt>Permission status</dt><dd>{state.captureDiagnostic.permissionStatus}</dd>
                    <dt>Sources</dt><dd>{state.captureDiagnostic.sourceCount}</dd>
                    <dt>Usable thumbnail</dt><dd>{state.captureDiagnostic.hasUsableThumbnail ? 'yes' : 'no'}</dd>
                    {state.captureDiagnostic.error ? <><dt>Error</dt><dd>{state.captureDiagnostic.error}</dd></> : null}
                  </dl>
                </details>
              ) : null}
            </div>
          ) : null}
          {!state.error && state.turns.length ? (
            <div className="visual-conversation" aria-label="Visual conversation">
              {state.turns.map((turn) => (
                <article className={`visual-turn visual-turn-${turn.role}`} key={turn.id}>
                  <span>{turn.role === 'user' ? turn.source === 'voice' ? 'You (voice)' : 'You' : 'Vision'}</span>
                  <p>{turn.text || (turn.role === 'assistant' && busy ? 'Thinking…' : '—')}{turn.role === 'assistant' && busy && turn.id === state.turns.at(-1)?.id ? <span className="stream-caret" /> : null}</p>
                </article>
              ))}
            </div>
          ) : null}
          {!state.error && !state.turns.length && state.text ? <p>{state.text}<span className={busy ? 'stream-caret' : ''} /></p> : null}
          {!state.error && !state.turns.length && !state.text ? <p className="visual-answer-placeholder">The visual answer will stream here without interrupting normal Auto Answer.</p> : null}
        </div>
        <details className="visual-context" open={false}>
          <summary>Last visual context{context ? ` · ${formatTime(context.capturedAt)}` : ''}</summary>
          {config.debugEnabled && requestDebug ? (
            <div className="visual-payload-debug">
              <p className="safe-debug-label">Visual debug enabled — safe summary only. Image base64 is hidden.</p>
              <dl>
                <dt>model</dt><dd>{requestDebug.model}</dd>
                <dt>modelLabel</dt><dd>{requestDebug.modelLabel}</dd>
                <dt>timestamp</dt><dd>{requestDebug.timestamp}</dd>
                <dt>source</dt><dd>{requestDebug.source === 'button' ? 'Ask Screen button' : requestDebug.source === 'follow-up' ? 'Visual follow-up' : 'global shortcut'}</dd>
                <dt>imageAttached</dt><dd>{String(requestDebug.imageAttached)}</dd>
                <dt>imageMime</dt><dd>{requestDebug.imageMime || '—'}</dd>
                <dt>imageDataUrlPrefix</dt><dd>{requestDebug.imageDataUrlPrefix || '—'}</dd>
                <dt>imageDataUrlLength</dt><dd>{requestDebug.imageDataUrlLength}</dd>
                <dt>previewPresent</dt><dd>{String(requestDebug.previewPresent)}</dd>
                <dt>detectedQuestion</dt><dd>{requestDebug.detectedQuestion || '—'}</dd>
                <dt>recentContext</dt><dd>{requestDebug.recentContext || '—'}</dd>
                <dt>manualQuestion</dt><dd>{requestDebug.manualQuestion || '—'}</dd>
                <dt>textPromptChars</dt><dd>{requestDebug.textPromptChars}</dd>
                <dt>maxTokens</dt><dd>{requestDebug.maxTokens}</dd>
                <dt>temperature</dt><dd>{requestDebug.temperature}</dd>
                <dt>visualSessionId</dt><dd>{requestDebug.visualSessionId || '—'}</dd>
                <dt>followUpEnabled</dt><dd>{String(requestDebug.followUpEnabled)}</dd>
                <dt>turnCount</dt><dd>{requestDebug.turnCount}</dd>
                <dt>usingPreviousScreenshot</dt><dd>{String(requestDebug.usingPreviousScreenshot)}</dd>
                <dt>historyTurnsSent</dt><dd>{requestDebug.historyTurnsSent}</dd>
                <dt>latestFollowUpQuestion</dt><dd>{requestDebug.latestFollowUpQuestion || '—'}</dd>
              </dl>
            </div>
          ) : context ? (
            <div className="visual-context-compact">
              <p>{requestDebug?.source === 'global-shortcut' ? 'Global shortcut' : requestDebug?.source === 'follow-up' ? 'Follow-up' : 'Ask Screen button'} · {state.sessionId ? `session ${state.sessionId.slice(0, 8)}` : 'visual request'}</p>
              <dl>
              <dt>detectedQuestion</dt><dd>{context.detectedQuestion || '—'}</dd>
              <dt>manualQuestion</dt><dd>{context.manualQuestion || '—'}</dd>
              </dl>
            </div>
          ) : <p>No screen capture has been sent.</p>}
          {config.debugEnabled ? <details className="visual-shortcut-debug">
            <summary>Global shortcut debug</summary>
            <dl>
              <dt>Configured</dt><dd>{config.shortcut}</dd>
              <dt>Registered</dt><dd>{config.shortcutDiagnostic?.registeredShortcut || 'none'}</dd>
              <dt>Fallback used</dt><dd>{config.shortcutDiagnostic?.fallbackUsed ? 'true' : 'false'}</dd>
              {config.shortcutDiagnostic?.registrationError ? <><dt>Error</dt><dd>{config.shortcutDiagnostic.registrationError}</dd></> : null}
              <dt>Voice configured</dt><dd>{config.voiceFollowUpShortcut}</dd>
              <dt>Voice registered</dt><dd>{config.voiceFollowUpShortcutDiagnostic?.registeredShortcut || (config.voiceFollowUpEnabled ? 'none' : 'disabled')}</dd>
              {config.voiceFollowUpShortcutDiagnostic?.registrationError ? <><dt>Voice error</dt><dd>{config.voiceFollowUpShortcutDiagnostic.registrationError}</dd></> : null}
            </dl>
          </details> : null}
        </details>
      </div>
      {config.followUpEnabled || config.voiceFollowUpEnabled ? (
        <form className="visual-follow-up" onSubmit={(event) => { event.preventDefault(); void submitFollowUp() }}>
          <div>
            {config.followUpEnabled ? (
              <textarea
                value={followUpQuestion}
                onChange={(event) => setFollowUpQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' || event.shiftKey) return
                  event.preventDefault()
                  void submitFollowUp()
                }}
                placeholder="Ask a follow-up about this screenshot..."
                rows={1}
                disabled={!canFollowUp}
                aria-label="Visual follow-up question"
              />
            ) : null}
            {!state.hasScreenshot ? <span>Capture a screen first.</span> : busy ? <span>Wait for the current visual answer.</span> : null}
            {state.hasScreenshot && !busy && config.voiceFollowUpEnabled && !voiceFollowUpAvailable ? <span>No recent speech question detected.</span> : null}
          </div>
          <div className="visual-follow-up-actions">
            {config.followUpEnabled ? <button className="button visual-follow-up-button" type="submit" disabled={!canFollowUp || !followUpQuestion.trim()}><Send size={13} /> Ask follow-up</button> : null}
            {config.voiceFollowUpEnabled && showVoiceAction ? (
              <button className="button visual-voice-follow-up-button" type="button" onClick={onVoiceFollowUp} disabled={!canVoiceFollowUp}>
                <Mic size={13} /> Ask visual from speech <kbd>{formatVisualShortcut(config.voiceFollowUpShortcutDiagnostic?.registeredShortcut || config.voiceFollowUpShortcut)}</kbd>
              </button>
            ) : null}
            {config.voiceFollowUpEnabled && showVoiceAction && config.voiceFollowUpShortcutDiagnostic && !config.voiceFollowUpShortcutDiagnostic.registeredShortcut
              ? <span className="visual-voice-warning">Voice visual shortcut unavailable</span>
              : null}
          </div>
        </form>
      ) : null}
    </section>
  )
}
