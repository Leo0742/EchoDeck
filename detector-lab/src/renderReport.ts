import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { DetectorReport, RankedFailure } from './types'

const percent = (value: number) => `${(value * 100).toFixed(2)}%`
const clean = (text: string) => text.replace(/\s+/gu, ' ').trim()

function renderFailures(title: string, rows: RankedFailure[]) {
  const lines = rows.map((row, index) => `${index + 1}. ${clean(row.text)} — ${row.reason}`)
  return [`## ${title}`, '', ...(lines.length ? lines : ['None.'])].join('\n')
}

export function renderMarkdown(report: DetectorReport, topN = 10) {
  const rejected = report.topFailureReasons.slice(0, topN).map((item) => `- ${item.reason}: ${item.count}`).join('\n') || '- None'
  return [
    '# EchoDeck Question Detector Lab', '',
    'Run completed successfully.', '',
    `Run: ${report.runId}`, `Dataset: ${report.datasetPath}`, '',
    `Dataset total turns: ${report.datasetTotalTurns}`,
    `Skipped dataset markers: ${report.skippedDatasetMarkers}`,
    `Evaluated turns: ${report.evaluatedTurns}`,
    `Expected questions: ${report.expectedQuestions}`,
    `Expected non-questions: ${report.expectedNonQuestions}`, '',
    `Recall: ${percent(report.recall)}`,
    `Precision: ${percent(report.precision)}`,
    `F1: ${percent(report.f1)}`,
    `Accuracy: ${percent(report.accuracy)}`,
    `False negatives: ${report.FN}`,
    `False positives: ${report.FP}`, '',
    renderFailures(`Top ${topN} missed questions`, report.topFalseNegatives.slice(0, topN)), '',
    renderFailures(`Top ${topN} false positives`, report.topFalsePositives.slice(0, topN)), '',
    '## Top rejected reasons', '', rejected, '',
    '## Remaining work', '',
    `- Missed questions: ${report.FN}`,
    `- False positives: ${report.FP}`,
    `- Skipped dataset markers: ${report.skippedDatasetMarkers}`,
    '- Detector tuning candidates: real FN/FP only', '',
    '## Next recommended action', '',
    'Use latest-codex-handoff.md for the next detector-tuning task.',
    'Do not tune using skipped artificial markers.', '',
    '## Codex handoff', '',
    '- detector-lab/reports/latest-codex-handoff.md',
    '- detector-lab/reports/latest-failure-groups.json',
    '- detector-lab/reports/latest-regression-candidates.jsonl'
  ].join('\n') + '\n'
}

async function main() {
  const jsonPath = resolve(process.argv[2] ?? 'detector-lab/reports/latest.json')
  const outputPath = resolve(process.argv[3] ?? 'detector-lab/reports/latest.md')
  const report = JSON.parse(await readFile(jsonPath, 'utf8')) as DetectorReport
  await writeFile(outputPath, renderMarkdown(report, Number(process.env.DETECTOR_REPORT_TOP_N ?? 10)), 'utf8')
  console.log(`Wrote ${outputPath}`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
