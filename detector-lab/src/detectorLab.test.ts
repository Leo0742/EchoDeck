import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { QuestionDetection } from '../../src/types'
import { evaluateDataset } from './evaluateDataset'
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
})
