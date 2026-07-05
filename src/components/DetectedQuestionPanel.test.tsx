import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { buildTextContextConfig } from '../textContextConfig'
import type { QuestionDetection, TextContextSnapshot } from '../types'
import { DetectedQuestionPanel } from './DetectedQuestionPanel'

const context: TextContextSnapshot = {
  enabled: true,
  session: { id: 'topic-1', createdAt: 'now', updatedAt: 'now', topicTitle: 'Python architecture', turns: [] },
  compactContext: 'Safe compact context only.',
  turnCount: 2,
  charCount: 601
}

const detection: QuestionDetection = {
  detected: true,
  confidence: .92,
  language: 'en',
  source: 'final',
  questionText: 'How would you design a reliable event-driven Python service?',
  recentContext: 'Earlier interview context.',
  rawSttSnippet: 'how would you design a reliable event driven python service',
  detectedAt: new Date('2026-07-03T09:30:00Z').getTime()
}

const base = {
  autoAnswerEnabled: true,
  textContextConfig: buildTextContextConfig({}),
  textContext: context
}

describe('Detected Question Card', () => {
  it('shows one focused waiting card before listening without stacked technical rows', () => {
    const html = renderToStaticMarkup(<DetectedQuestionPanel {...base} detection={null} autoStatus={{ phase: 'idle', message: 'idle' }} />)
    expect(html).toContain('Waiting for interviewer question…')
    expect(html).toContain('Start listening or press H to ask last 15s.')
    expect(html).not.toContain('Current detected question')
    expect(html).not.toContain('Turns:')
    expect(html).not.toContain('Detected</dt>')
  })

  it('makes the detected question primary and keeps context compact', () => {
    const html = renderToStaticMarkup(<DetectedQuestionPanel {...base} detection={detection} autoStatus={{ phase: 'complete', message: 'complete' }} />)
    expect(html).toContain(detection.questionText)
    expect(html).toContain('Auto final')
    expect(html).toContain('EN')
    expect(html).toContain('92%')
    expect(html).toContain('Context ON · 2 turns')
    expect(html).not.toContain('601 / 20000 chars')
    expect(html).not.toContain('Raw snippet')
    expect(html).toContain('question-card-question')
    expect(html).not.toContain('question-card-details-open')
  })

  it('labels a short Russian question clearly', () => {
    const ru = { ...detection, language: 'ru' as const, questionText: 'Что такое замыкание?', confidence: .88 }
    const html = renderToStaticMarkup(<DetectedQuestionPanel {...base} detection={ru} autoStatus={{ phase: 'detected', message: 'detected' }} />)
    expect(html).toContain('Что такое замыкание?')
    expect(html).toContain('RU')
    expect(html).toContain('88%')
  })

  it('reveals timestamps, counters, topic, and full-question state only in Details', () => {
    const longDetection = { ...detection, questionText: `${detection.questionText} Explain delivery guarantees, retries, idempotency, observability, scaling, and failure recovery in detail.` }
    const html = renderToStaticMarkup(<DetectedQuestionPanel {...base} detection={longDetection} requestStartedAt={detection.detectedAt + 800} detailsDefault autoStatus={{ phase: 'streaming', message: 'streaming' }} />)
    expect(html).toContain('question-card-details-open')
    expect(html).toContain('Detected</dt>')
    expect(html).toContain('Request</dt>')
    expect(html).toContain('2 / 999 turns · 601 / 20000 chars')
    expect(html).toContain('Python architecture')
    expect(html).toContain('Raw snippet')
    expect(html).not.toContain('Ask now')
  })

  it('does not render secrets, Visual payload debug, or inline counters by default', () => {
    const html = renderToStaticMarkup(<DetectedQuestionPanel {...base} detection={detection} autoStatus={{ phase: 'detected', message: 'detected' }} />)
    expect(html).not.toContain('POLZA_API_KEY')
    expect(html).not.toContain('data:image/')
    expect(html).not.toContain('imageDataUrl')
    expect(html).not.toContain('601 / 20000 chars')
  })

  it('shows a concise rejection message and reason without cluttering the detected-question area', () => {
    const html = renderToStaticMarkup(<DetectedQuestionPanel
      {...base}
      detection={null}
      detailsDefault
      autoStatus={{ phase: 'waiting-clearer', message: 'Ignored household command.', reason: 'rejected-household-command' }}
    />)
    expect(html).toContain('Ignored household command.')
    expect(html).toContain('Detection reason')
    expect(html).toContain('rejected-household-command')
    expect(html).not.toContain('Detected question</span>')
  })
})
