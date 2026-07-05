import type { EvaluatedRow, FailureGroup, RegressionCandidate } from './types'

export function normalizeFailureText(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/\s+/gu, ' ')
    .replace(/[.!?,;:…]+$/gu, '')
    .trim()
}

function increment(record: Record<string, number>, key: string) {
  record[key] = (record[key] ?? 0) + 1
}

export function countBy(rows: EvaluatedRow[], field: 'kind' | 'topic') {
  const counts: Record<string, number> = {}
  for (const row of rows) increment(counts, row[field])
  return Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])))
}

export function countReasons(rows: EvaluatedRow[]) {
  const counts: Record<string, number> = {}
  for (const row of rows) increment(counts, row.detection.reason ?? 'unknown')
  return Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])))
}

export function groupFailures(rows: EvaluatedRow[], outcome: 'FN' | 'FP'): FailureGroup[] {
  const grouped = new Map<string, FailureGroup>()
  for (const row of rows.filter((item) => item.outcome === outcome && item.kind !== 'visual_context_marker')) {
    const normalizedText = normalizeFailureText(row.text)
    const existing = grouped.get(normalizedText) ?? {
      normalizedText, text: row.text, count: 0, sourceFailureIds: [], reasons: {}, topics: {}, kinds: {},
      failureType: outcome === 'FN' ? 'false_negative' as const : 'false_positive' as const
    }
    existing.count += 1
    existing.sourceFailureIds.push(row.id)
    increment(existing.reasons, row.detection.reason ?? 'unknown')
    increment(existing.topics, row.topic)
    increment(existing.kinds, row.kind)
    grouped.set(normalizedText, existing)
  }
  return [...grouped.values()].sort((a, b) => b.count - a.count || a.normalizedText.localeCompare(b.normalizedText))
}

function mostFrequent(record: Record<string, number>) {
  return Object.entries(record).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? 'unknown'
}

function testName(group: FailureGroup) {
  const prefix = group.failureType === 'false_negative' ? 'accepts' : 'rejects'
  const text = group.normalizedText.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').slice(0, 6).join(' ')
  return `${prefix} ${text || 'failure case'}`
}

export function buildRegressionCandidates(rows: EvaluatedRow[], limit = 50): RegressionCandidate[] {
  const rowById = new Map(rows.map((row) => [row.id, row]))
  return [...groupFailures(rows, 'FN'), ...groupFailures(rows, 'FP')]
    .filter((group) => !group.normalizedText.includes('visual context active'))
    .sort((a, b) => b.count - a.count || (a.failureType === 'false_negative' ? -1 : 1))
    .slice(0, limit)
    .map((group) => {
      const example = rowById.get(group.sourceFailureIds[0] ?? '')
      return {
        sourceFailureIds: group.sourceFailureIds,
        text: group.text,
        expectedQuestion: group.failureType === 'false_negative',
        hasTextContext: Boolean(example?.hasTextContext),
        hasVisualContext: Boolean(example?.hasVisualContext),
        kind: mostFrequent(group.kinds),
        topic: mostFrequent(group.topics),
        failureType: group.failureType,
        reason: mostFrequent(group.reasons),
        suggestedTestName: testName(group)
      }
    })
}
