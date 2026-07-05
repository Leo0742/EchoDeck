import type { Counts, EvaluatedRow } from './types'

export function safeDivide(numerator: number, denominator: number) {
  return denominator === 0 ? 0 : numerator / denominator
}

export function computeMetrics(rows: EvaluatedRow[]): Counts {
  const TP = rows.filter((row) => row.outcome === 'TP').length
  const FP = rows.filter((row) => row.outcome === 'FP').length
  const FN = rows.filter((row) => row.outcome === 'FN').length
  const TN = rows.filter((row) => row.outcome === 'TN').length
  const recall = safeDivide(TP, TP + FN)
  const precision = safeDivide(TP, TP + FP)
  return {
    totalTurns: rows.length,
    expectedQuestions: TP + FN,
    expectedNonQuestions: TN + FP,
    TP, FP, FN, TN,
    recall,
    precision,
    accuracy: safeDivide(TP + TN, rows.length),
    f1: safeDivide(2 * precision * recall, precision + recall),
    falseNegativeRate: safeDivide(FN, TP + FN),
    falsePositiveRate: safeDivide(FP, FP + TN)
  }
}

export function groupMetrics(rows: EvaluatedRow[], field: 'topic' | 'kind' | 'speaker') {
  const groups: Record<string, EvaluatedRow[]> = {}
  for (const row of rows) (groups[row[field]] ??= []).push(row)
  return Object.fromEntries(Object.entries(groups).sort(([a], [b]) => a.localeCompare(b)).map(([key, values]) => [key, computeMetrics(values)]))
}
