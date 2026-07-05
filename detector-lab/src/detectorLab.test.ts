import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { QuestionDetection } from '../../src/types'
import { evaluateDataset } from './evaluateDataset'
import { buildRegressionCandidates, groupFailures } from './failureAnalysis'
import { parseDatasetJsonl } from './loadDataset'
import { computeMetrics } from './metrics'
import { renderMarkdown } from './renderReport'
import { sendTelegramReport } from './telegram'
import type { DetectorReport, EvaluatedRow } from './types'

const row = (expectedQuestion: boolean, text = 'What is REST?') => ({
  id: `id-${text}`, dialogueId: 'dialogue', turnIndex: 1, speaker: 'interviewer', text,
  expectedQuestion, kind: expectedQuestion ? 'main_question' : 'noise', topic: 'backend',
  hasTextContext: true, hasVisualContext: true
})
const detection = (detected: boolean): QuestionDetection => ({ detected, reason: detected ? 'direct-question' : 'rejected-no-interview-signal', confidence: detected ? 0.9 : 0, questionText: 'x', language: 'en', source: 'final', recentContext: '', rawSttSnippet: '', detectedAt: 1 })

describe('detector lab', () => {
  it('parses valid JSONL rows', () => expect(parseDatasetJsonl(JSON.stringify(row(true)))).toHaveLength(1))
  it('reports malformed lines clearly', () => expect(() => parseDatasetJsonl(`${JSON.stringify(row(true))}\n{bad`)).toThrow('Dataset line 2: malformed JSON'))
  it('computes TP, FP, FN, and TN', () => {
    const values = ['TP', 'FP', 'FN', 'TN'].map((outcome) => ({ outcome })) as EvaluatedRow[]
    expect(computeMetrics(values)).toMatchObject({ TP: 1, FP: 1, FN: 1, TN: 1, recall: 0.5, precision: 0.5, accuracy: 0.5, f1: 0.5 })
  })
  it('renders recall, precision, and F1', () => {
    const report = { recall: 0.5, precision: 0.6, f1: 0.55, accuracy: 0.7, totalTurns: 1, expectedQuestions: 1, expectedNonQuestions: 0, FN: 0, FP: 0, runId: 'run', datasetPath: 'data', topFalseNegatives: [], topFalsePositives: [], topFailureReasons: [], suggestedNextTestAdditions: [] } as unknown as DetectorReport
    expect(renderMarkdown(report)).toMatch(/Recall: 50.00%[\s\S]*Precision: 60.00%[\s\S]*F1: 55.00%/)
  })
  it('passes text and visual context to the detector', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'detector-lab-'))
    const dataset = join(dir, 'data.jsonl')
    await writeFile(dataset, JSON.stringify(row(true)))
    const detector = vi.fn(() => detection(true))
    await evaluateDataset(dataset, { detector, reportsDir: join(dir, 'reports') })
    expect(detector).toHaveBeenCalledWith(expect.objectContaining({ hasTextContext: true, hasVisualContext: true }))
  })
  it('writes false_negative and false_positive failure rows', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'detector-lab-'))
    const dataset = join(dir, 'data.jsonl')
    await writeFile(dataset, [row(true, 'miss'), row(false, 'false alarm')].map((item) => JSON.stringify(item)).join('\n'))
    const detector = vi.fn().mockReturnValueOnce(detection(false)).mockReturnValueOnce(detection(true))
    await evaluateDataset(dataset, { detector, reportsDir: join(dir, 'reports') })
    const content = await readFile(join(dir, 'reports/failures.jsonl'), 'utf8')
    expect(content).toContain('"failureType":"false_negative"')
    expect(content).toContain('"failureType":"false_positive"')
  })
  it('does not print the Telegram token and tolerates a missing chat id', async () => {
    const log = { log: vi.fn(), warn: vi.fn() }
    const result = await sendTelegramReport({ TELEGRAM_BOT_TOKEN: 'super-secret-token' }, 'unused', log)
    expect(result).toEqual({ sent: false, reason: 'missing_chat_id' })
    expect(JSON.stringify(log)).not.toContain('super-secret-token')
  })
  it('skips visual context markers without calling the detector or affecting metrics and failures', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'detector-lab-'))
    const dataset = join(dir, 'data.jsonl')
    const marker = { ...row(false, '[visual context active: screenshot/slide/task]'), id: 'marker', kind: 'visual_context_marker' }
    await writeFile(dataset, [marker, row(true, 'real question')].map((item) => JSON.stringify(item)).join('\n'))
    const detector = vi.fn(() => detection(true))
    const report = await evaluateDataset(dataset, { detector, reportsDir: join(dir, 'reports'), logger: false })
    expect(detector).toHaveBeenCalledTimes(1)
    expect(report).toMatchObject({ datasetTotalTurns: 2, skippedDatasetMarkers: 1, evaluatedTurns: 1, TP: 1, FP: 0, FN: 0, TN: 0, precision: 1, recall: 1, f1: 1, accuracy: 1 })
    expect(await readFile(join(dir, 'reports/failures.jsonl'), 'utf8')).not.toContain('visual_context_marker')
    expect(report.topFalsePositives).toEqual([])
  })
  it('writes Codex handoff, grouping, and regression artifacts with separated issue classes', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'detector-lab-'))
    const dataset = join(dir, 'data.jsonl')
    const marker = { ...row(false, '[visual context active: screenshot/slide/task]'), id: 'marker', kind: 'visual_context_marker' }
    await writeFile(dataset, [marker, row(true, 'Подробнее.'), { ...row(true, 'подробнее!'), id: 'repeat' }].map((item) => JSON.stringify(item)).join('\n'))
    await evaluateDataset(dataset, { detector: () => detection(false), reportsDir: join(dir, 'reports'), logger: false })
    const handoff = JSON.parse(await readFile(join(dir, 'reports/latest-codex-handoff.json'), 'utf8'))
    const markdown = await readFile(join(dir, 'reports/latest-codex-handoff.md'), 'utf8')
    expect(handoff).toMatchObject({ skippedDatasetMarkers: 1 })
    expect(handoff.detectorIssues).toBeDefined()
    expect(handoff.datasetIssues).toBeDefined()
    expect(handoff.skippedArtificialMarkers).toHaveLength(1)
    expect(handoff.topFalseNegativesGrouped[0]).toMatchObject({ normalizedText: 'подробнее', count: 2 })
    expect(markdown).toContain('Do not change detector rules unless this task is specifically about detector tuning.')
    for (const file of ['latest-failure-groups.json', 'latest-regression-candidates.jsonl']) {
      expect((await readFile(join(dir, `reports/${file}`), 'utf8')).length).toBeGreaterThan(0)
    }
    expect(await readFile(join(dir, 'reports/latest-regression-candidates.jsonl'), 'utf8')).not.toContain('visual_context_marker')
  })
  it('groups repeated normalized failures and excludes markers from regression candidates', () => {
    const base = { ...row(true, 'How exactly?'), detection: detection(false), outcome: 'FN' as const }
    const rows = [base, { ...base, id: 'repeat', text: ' how exactly!!! ' }, { ...base, id: 'marker', text: '[visual context active: screenshot/slide/task]', kind: 'visual_context_marker' }] as EvaluatedRow[]
    expect(groupFailures(rows, 'FN')[0]).toMatchObject({ normalizedText: 'how exactly', count: 2 })
    expect(buildRegressionCandidates(rows)).toHaveLength(1)
  })
  it('renders Telegram-ready remaining work and Codex handoff paths', () => {
    const report = { recall: 1, precision: 1, f1: 1, accuracy: 1, totalTurns: 1, datasetTotalTurns: 2, skippedDatasetMarkers: 1, evaluatedTurns: 1, expectedQuestions: 1, expectedNonQuestions: 0, FN: 0, FP: 0, runId: 'run', datasetPath: 'data', topFalseNegatives: [], topFalsePositives: [], topFailureReasons: [] } as unknown as DetectorReport
    const markdown = renderMarkdown(report)
    expect(markdown).toContain('## Remaining work')
    expect(markdown).toContain('detector-lab/reports/latest-codex-handoff.md')
  })
})
