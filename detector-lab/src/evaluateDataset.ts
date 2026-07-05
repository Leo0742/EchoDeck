import { mkdir, writeFile } from 'node:fs/promises'
import { relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { detectQuestion } from '../../src/questionDetector'
import type { DetectQuestionInput } from '../../src/questionDetector'
import type { QuestionDetection } from '../../src/types'
import { loadDataset } from './loadDataset'
import { computeMetrics, groupMetrics } from './metrics'
import { buildRegressionCandidates, countBy, countReasons, groupFailures } from './failureAnalysis'
import { buildCodexHandoff, renderCodexHandoff } from './renderHandoff'
import { renderMarkdown } from './renderReport'
import type { DatasetRow, DetectorReport, EvaluatedRow, FailureRecord, RankedFailure } from './types'

export type Detector = (input: DetectQuestionInput) => QuestionDetection

function timestamp(date: Date) {
  return date.toISOString().replace(/T/u, '_').replace(/:/gu, '-').replace(/\.\d{3}Z$/u, '')
}

function classify(expected: boolean, actual: boolean): EvaluatedRow['outcome'] {
  if (expected) return actual ? 'TP' : 'FN'
  return actual ? 'FP' : 'TN'
}

function rankFailure(row: EvaluatedRow): RankedFailure {
  return { id: row.id, text: row.text, reason: row.detection.reason ?? 'unknown', topic: row.topic, kind: row.kind, confidence: row.detection.confidence ?? 0 }
}

function failureRecord(row: EvaluatedRow): FailureRecord {
  return {
    id: row.id, dialogueId: row.dialogueId, turnIndex: row.turnIndex, speaker: row.speaker,
    topic: row.topic, kind: row.kind, text: row.text, expectedQuestion: row.expectedQuestion,
    actualDetected: row.detection.detected, reason: row.detection.reason ?? 'unknown', confidence: row.detection.confidence ?? 0,
    questionText: row.detection.questionText ?? '', language: row.detection.language ?? 'auto',
    hasTextContext: Boolean(row.hasTextContext), hasVisualContext: Boolean(row.hasVisualContext),
    failureType: row.outcome === 'FN' ? 'false_negative' : 'false_positive'
  }
}

function failureReasons(rows: EvaluatedRow[]) {
  const counts = new Map<string, number>()
  for (const row of rows.filter((item) => item.outcome === 'FN' || item.outcome === 'FP')) {
    const reason = row.detection.reason ?? 'unknown'
    counts.set(reason, (counts.get(reason) ?? 0) + 1)
  }
  return [...counts].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason))
}

function suggestions(rows: EvaluatedRow[]) {
  const failures = rows.filter((row) => row.outcome === 'FN' || row.outcome === 'FP')
  const result = ['Add paraphrases around the most frequent failure reasons while preserving the current baseline.']
  if (failures.some((row) => row.requiresContext)) result.push('Add paired context/no-context cases for contextual follow-ups.')
  if (failures.some((row) => row.hasVisualContext)) result.push('Add more visual-reference prompts with and without visual context.')
  result.push('Add minimal pairs for the highest-error topic and kind before changing detector rules.')
  return result
}

export async function evaluateDataset(datasetPath: string, options: { detector?: Detector; reportsDir?: string; now?: Date; logger?: Pick<Console, 'log'> | false } = {}) {
  const started = options.now ?? new Date()
  const logger = options.logger === false ? undefined : options.logger ?? console
  logger?.log('Evaluation started.')
  const rows = await loadDataset(datasetPath)
  logger?.log(`Dataset loaded: ${rows.length} total turns.`)
  const skippedMarkers = rows.filter((row) => row.kind === 'visual_context_marker')
  const evaluationRows = rows.filter((row) => row.kind !== 'visual_context_marker')
  logger?.log(`Skipped dataset markers: ${skippedMarkers.length}.`)
  logger?.log(`Evaluated turn count: ${evaluationRows.length}.`)
  const detector = options.detector ?? detectQuestion
  const evaluated: EvaluatedRow[] = evaluationRows.map((row: DatasetRow) => {
    const result = detector({
      source: 'final', text: row.text,
      hasTextContext: Boolean(row.hasTextContext), hasVisualContext: Boolean(row.hasVisualContext)
    })
    return {
      ...row,
      detection: { detected: result.detected, reason: result.reason, confidence: result.confidence, questionText: result.questionText, language: result.language },
      outcome: classify(row.expectedQuestion, result.detected)
    }
  })
  const finished = new Date()
  const runId = timestamp(started)
  const failures = evaluated.filter((row) => row.outcome === 'FN' || row.outcome === 'FP')
  const report: DetectorReport = {
    runId, startedAt: started.toISOString(), finishedAt: finished.toISOString(), datasetPath: relative(process.cwd(), resolve(datasetPath)),
    ...computeMetrics(evaluated),
    datasetTotalTurns: rows.length, skippedDatasetMarkers: skippedMarkers.length, evaluatedTurns: evaluated.length,
    byTopic: groupMetrics(evaluated, 'topic'), byKind: groupMetrics(evaluated, 'kind'), bySpeaker: groupMetrics(evaluated, 'speaker'),
    topFailureReasons: failureReasons(evaluated),
    topFalseNegatives: failures.filter((row) => row.outcome === 'FN').map(rankFailure),
    topFalsePositives: failures.filter((row) => row.outcome === 'FP').sort((a, b) => b.detection.confidence - a.detection.confidence).map(rankFailure),
    suggestedNextTestAdditions: suggestions(evaluated)
  }
  const reportsDir = resolve(options.reportsDir ?? 'detector-lab/reports')
  const historyDir = resolve(reportsDir, 'history')
  await mkdir(historyDir, { recursive: true })
  const json = `${JSON.stringify(report, null, 2)}\n`
  const markdown = renderMarkdown(report, Number(process.env.DETECTOR_REPORT_TOP_N ?? 10))
  const failureJsonl = failures.map((row) => JSON.stringify(failureRecord(row))).join('\n') + (failures.length ? '\n' : '')
  const regressionCandidates = buildRegressionCandidates(evaluated)
  const handoff = buildCodexHandoff(report, evaluated, skippedMarkers, regressionCandidates)
  const handoffJson = `${JSON.stringify(handoff, null, 2)}\n`
  const handoffMarkdown = renderCodexHandoff(handoff)
  const failureGroups = {
    falseNegatives: groupFailures(evaluated, 'FN'), falsePositives: groupFailures(evaluated, 'FP'),
    byReason: countReasons(failures), byKind: countBy(failures, 'kind'), byTopic: countBy(failures, 'topic')
  }
  const failureGroupsJson = `${JSON.stringify(failureGroups, null, 2)}\n`
  const regressionJsonl = regressionCandidates.map((candidate) => JSON.stringify(candidate)).join('\n') + (regressionCandidates.length ? '\n' : '')
  await Promise.all([
    writeFile(resolve(reportsDir, 'latest.json'), json), writeFile(resolve(reportsDir, 'latest.md'), markdown),
    writeFile(resolve(reportsDir, 'failures.jsonl'), failureJsonl),
    writeFile(resolve(reportsDir, 'latest-codex-handoff.json'), handoffJson), writeFile(resolve(reportsDir, 'latest-codex-handoff.md'), handoffMarkdown),
    writeFile(resolve(reportsDir, 'latest-failure-groups.json'), failureGroupsJson), writeFile(resolve(reportsDir, 'latest-regression-candidates.jsonl'), regressionJsonl),
    writeFile(resolve(historyDir, `${runId}.json`), json), writeFile(resolve(historyDir, `${runId}.md`), markdown),
    writeFile(resolve(historyDir, `${runId}-codex-handoff.json`), handoffJson), writeFile(resolve(historyDir, `${runId}-codex-handoff.md`), handoffMarkdown),
    writeFile(resolve(historyDir, `${runId}-failure-groups.json`), failureGroupsJson), writeFile(resolve(historyDir, `${runId}-regression-candidates.jsonl`), regressionJsonl)
  ])
  logger?.log(`Evaluation completed: TP=${report.TP} FP=${report.FP} FN=${report.FN} TN=${report.TN}.`)
  logger?.log(`Reports written to ${reportsDir}.`)
  return report
}

async function main() {
  const datasetPath = process.argv[2] ?? process.env.DETECTOR_DATASET_PATH
  if (!datasetPath) throw new Error('Dataset path is required: npm run detector:eval -- <path>')
  const report = await evaluateDataset(datasetPath)
  console.log(`Run completed successfully: ${report.evaluatedTurns} evaluated turns (${report.skippedDatasetMarkers} markers skipped).`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
