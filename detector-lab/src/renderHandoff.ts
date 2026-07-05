import { countBy, countReasons, groupFailures } from './failureAnalysis'
import type { CodexHandoff, DatasetRow, DetectorReport, EvaluatedRow, RegressionCandidate } from './types'

const percent = (value: number) => `${(value * 100).toFixed(2)}%`

function listCounts(values: Record<string, number>) {
  const entries = Object.entries(values)
  return entries.length ? entries.map(([name, count]) => `- ${name}: ${count}`).join('\n') : '- None'
}

function grouped(title: string, groups: ReturnType<typeof groupFailures>) {
  const lines = groups.slice(0, 10).map((group, index) => `${index + 1}. ${group.text} — ${group.count} occurrence(s); IDs: ${group.sourceFailureIds.slice(0, 5).join(', ')}; reasons: ${JSON.stringify(group.reasons)}`)
  return [`## ${title}`, '', ...(lines.length ? lines : ['None.'])].join('\n')
}

export function buildCodexHandoff(report: DetectorReport, evaluated: EvaluatedRow[], skipped: DatasetRow[], candidates: RegressionCandidate[]): CodexHandoff {
  const failures = evaluated.filter((row) => row.outcome === 'FN' || row.outcome === 'FP')
  const fnGroups = groupFailures(evaluated, 'FN')
  const fpGroups = groupFailures(evaluated, 'FP')
  const detectorIssues = [
    `${report.FN} real questions were missed; prioritize repeated false-negative groups.`,
    `${report.FP} real non-questions were detected; review repeated false-positive groups.`
  ]
  const datasetIssues = skipped.length
    ? [`${skipped.length} artificial visual_context_marker rows were excluded from detector calls and primary metrics.`]
    : ['No artificial dataset markers were found.']
  const suggestedNextTasks = [
    'Use repeated real false negatives to add narrowly scoped detector patterns and regression tests.',
    'Review the highest-frequency real false positives before changing broad technical-topic matching.',
    'Do not tune using skipped artificial markers.'
  ]
  return {
    runId: report.runId, datasetPath: report.datasetPath,
    datasetTotalTurns: report.datasetTotalTurns, skippedDatasetMarkers: report.skippedDatasetMarkers, evaluatedTurns: report.evaluatedTurns,
    metrics: { recall: report.recall, precision: report.precision, accuracy: report.accuracy, f1: report.f1, falseNegativeRate: report.falseNegativeRate, falsePositiveRate: report.falsePositiveRate },
    counts: { expectedQuestions: report.expectedQuestions, expectedNonQuestions: report.expectedNonQuestions, TP: report.TP, FP: report.FP, FN: report.FN, TN: report.TN },
    topFalseNegativesGrouped: fnGroups.slice(0, 20), topFalsePositivesGrouped: fpGroups.slice(0, 20),
    failuresByReason: countReasons(failures), failuresByKind: countBy(failures, 'kind'), failuresByTopic: countBy(failures, 'topic'),
    detectorReasons: countReasons(evaluated), datasetIssues, detectorIssues,
    skippedArtificialMarkers: skipped.length ? [{ kind: 'visual_context_marker', count: skipped.length, exampleText: skipped[0]?.text ?? '' }] : [],
    suggestedRegressionCases: candidates, suggestedNextTasks,
    remainingWorkSummary: `${report.FN} missed questions and ${report.FP} false positives remain after excluding ${report.skippedDatasetMarkers} artificial markers.`
  }
}

export function renderCodexHandoff(handoff: CodexHandoff) {
  return [
    '# EchoDeck Detector Lab — Codex Handoff', '',
    `Run ID: ${handoff.runId}`, `Dataset: ${handoff.datasetPath}`,
    `Dataset total turns: ${handoff.datasetTotalTurns}`, `Skipped dataset markers: ${handoff.skippedDatasetMarkers}`, `Evaluated turns: ${handoff.evaluatedTurns}`, '',
    `TP / FP / FN / TN: ${handoff.counts.TP} / ${handoff.counts.FP} / ${handoff.counts.FN} / ${handoff.counts.TN}`,
    `Recall: ${percent(handoff.metrics.recall)}`, `Precision: ${percent(handoff.metrics.precision)}`, `F1: ${percent(handoff.metrics.f1)}`, `Accuracy: ${percent(handoff.metrics.accuracy)}`,
    `False negatives: ${handoff.counts.FN}`, `False positives: ${handoff.counts.FP}`, '',
    grouped('Top false negatives grouped by normalized text', handoff.topFalseNegativesGrouped), '',
    grouped('Top false positives grouped by normalized text', handoff.topFalsePositivesGrouped), '',
    '## Failure groups by reason', '', listCounts(handoff.failuresByReason), '',
    '## Failure groups by kind', '', listCounts(handoff.failuresByKind), '',
    '## Failure groups by topic', '', listCounts(handoff.failuresByTopic), '',
    '## Detector reasons', '', listCounts(handoff.detectorReasons), '',
    '## A) Detector issues / missing patterns', '', ...handoff.detectorIssues.map((item) => `- ${item}`), '',
    '## B) Dataset or evaluator issues', '', ...handoff.datasetIssues.map((item) => `- ${item}`), '',
    '## C) Skipped artificial markers', '',
    ...(handoff.skippedArtificialMarkers.length ? handoff.skippedArtificialMarkers.map((item) => `- ${item.kind}: ${item.count}; example: ${item.exampleText}. This is not a detector bug.`) : ['- None.']), '',
    '## Detector tuning candidates', '', ...handoff.suggestedRegressionCases.slice(0, 20).map((item) => `- ${item.suggestedTestName}: ${item.text} (${item.failureType}, ${item.reason})`), '',
    '## Concrete recommended next changes', '', ...handoff.suggestedNextTasks.map((item) => `- ${item}`), '',
    '## Suggested regression test cases to add', '', ...handoff.suggestedRegressionCases.slice(0, 20).map((item) => `- ${item.suggestedTestName} — expectedQuestion=${item.expectedQuestion}; source IDs: ${item.sourceFailureIds.join(', ')}`), '',
    '## Remaining work', '', handoff.remainingWorkSummary, '',
    '> Do not change detector rules unless this task is specifically about detector tuning.'
  ].join('\n') + '\n'
}
