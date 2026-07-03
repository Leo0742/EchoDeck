import { Fragment, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { modelsForMode } from '../answerModels'
import type { AnswerModel, PartialTranscript, TranscriptSegment, VisualSafeConfig } from '../types'
import type { VisualAnswerState } from '../visualState'
import { loadWorkspaceWidths, MIN_WORKSPACE_COLUMN_WIDTH, resetWorkspaceWidths, saveWorkspaceWidths, workspaceGridTemplate } from '../workspaceLayout'
import type { AnswerViewStates } from './AnswerWorkspace'
import { AnswerColumn } from './AnswerColumn'
import { CompactVisualColumn } from './CompactVisualColumn'
import { TranscriptStrip } from './TranscriptStrip'

interface Props {
  models: AnswerModel[]; answers: AnswerViewStates; segments: TranscriptSegment[]; partial: PartialTranscript | null
  visualConfig: VisualSafeConfig; visualState: VisualAnswerState; transcriptDefaultExpanded: boolean
  listening: boolean
  previewDefaultExpanded: boolean; showVisualDebug: boolean; rememberLayout: boolean; resetNonce: number
  onCopyAnswer: (text: string, label: string) => void; onAskScreen: () => void; onCopyVisual: (text: string) => void
  onCancelVisual: () => void; onVisualFollowUp: (question: string) => Promise<boolean>; onVoiceVisualFollowUp: () => void
}

export function ResizableLiveWorkspace(props: Props) {
  const visibleModels = modelsForMode(props.models, false).slice(0, 3)
  const [transcriptExpanded, setTranscriptExpanded] = useState(props.transcriptDefaultExpanded)
  const [widths, setWidths] = useState<number[] | null>(() => props.rememberLayout ? loadWorkspaceWidths(localStorage) : null)
  const gridRef = useRef<HTMLDivElement>(null)
  const resetSeen = useRef(props.resetNonce)
  useEffect(() => {
    if (resetSeen.current === props.resetNonce) return
    resetSeen.current = props.resetNonce
    resetWorkspaceWidths(localStorage)
    setWidths(null)
  }, [props.resetNonce])
  const startResize = (index: number, event: ReactPointerEvent) => {
    event.preventDefault()
    const panels = [...(gridRef.current?.querySelectorAll<HTMLElement>('[data-resizable-panel]') ?? [])]
    const current = widths ?? panels.map((panel) => panel.getBoundingClientRect().width)
    const startX = event.clientX
    const left = current[index]
    const right = current[index + 1]
    const move = (moveEvent: PointerEvent) => {
      const delta = moveEvent.clientX - startX
      const next = [...current]
      next[index] = Math.max(MIN_WORKSPACE_COLUMN_WIDTH, left + delta)
      next[index + 1] = Math.max(MIN_WORKSPACE_COLUMN_WIDTH, right - delta)
      setWidths(next)
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      setWidths((latest) => { if (latest && props.rememberLayout) saveWorkspaceWidths(localStorage, latest); return latest })
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end, { once: true })
  }
  const template = workspaceGridTemplate(widths)
  return (
    <section className="live-workspace-v2">
      <TranscriptStrip segments={props.segments} partial={props.partial} listening={props.listening} expanded={transcriptExpanded} onToggle={() => setTranscriptExpanded((value) => !value)} />
      <div className="resizable-workspace-scroll">
        <div className="resizable-workspace-grid" ref={gridRef} style={{ gridTemplateColumns: template }}>
          {visibleModels.map((model, index) => <Fragment key={model.id}><div data-resizable-panel><AnswerColumn title={model.label} sequence={String(index + 1).padStart(2, '0')} {...(props.answers[model.id] ?? { status: 'idle', text: '' })} onCopy={() => props.onCopyAnswer(props.answers[model.id]?.text ?? '', model.label)} /></div><div className="workspace-resizer" role="separator" aria-label={`Resize after ${model.label}`} onPointerDown={(event) => startResize(index, event)} /></Fragment>)}
          <CompactVisualColumn config={props.visualConfig} state={props.visualState} previewDefaultExpanded={props.previewDefaultExpanded} showDebug={props.showVisualDebug} onAskScreen={props.onAskScreen} onCopy={props.onCopyVisual} onCancel={props.onCancelVisual} onFollowUp={props.onVisualFollowUp} onVoiceFollowUp={props.onVoiceVisualFollowUp} />
        </div>
      </div>
    </section>
  )
}

export { resetWorkspaceWidths }
