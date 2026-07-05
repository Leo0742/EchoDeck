export const COMPACT_WORKSPACE_LAYOUT_STORAGE_KEY = 'echodeck.compact-workspace.columns.v1'
export const MIN_COMPACT_COLUMN_WIDTH = 220
const DEFAULT_COMPACT_WEIGHTS = [1, 1, 1]

export function normalizeCompactWidths(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length !== 3) return null
  const widths = value.map(Number)
  if (widths.some((width) => !Number.isFinite(width))) return null
  return widths.map((width) => Math.max(MIN_COMPACT_COLUMN_WIDTH, Math.min(1000, Math.round(width))))
}

export function loadCompactWidths(storage: Pick<Storage, 'getItem'>): number[] | null {
  try { return normalizeCompactWidths(JSON.parse(storage.getItem(COMPACT_WORKSPACE_LAYOUT_STORAGE_KEY) ?? 'null')) } catch { return null }
}

export function saveCompactWidths(storage: Pick<Storage, 'setItem'>, widths: number[]) {
  const normalized = normalizeCompactWidths(widths)
  if (normalized) storage.setItem(COMPACT_WORKSPACE_LAYOUT_STORAGE_KEY, JSON.stringify(normalized))
}

export function resetCompactWidths(storage: Pick<Storage, 'removeItem'>) {
  storage.removeItem(COMPACT_WORKSPACE_LAYOUT_STORAGE_KEY)
}

export function resizeCompactPair(widths: number[], index: number, delta: number): number[] {
  const normalized = normalizeCompactWidths(widths)
  if (!normalized || index < 0 || index >= normalized.length - 1) return widths
  const left = normalized[index]
  const right = normalized[index + 1]
  const safeDelta = Math.max(MIN_COMPACT_COLUMN_WIDTH - left, Math.min(right - MIN_COMPACT_COLUMN_WIDTH, delta))
  const next = [...normalized]
  next[index] = left + safeDelta
  next[index + 1] = right - safeDelta
  return next
}

export function compactGridTemplate(widths: number[] | null): string {
  const normalized = normalizeCompactWidths(widths)
  const average = normalized ? normalized.reduce((sum, width) => sum + width, 0) / normalized.length : 1
  const weights = normalized ? normalized.map((width) => width / average) : DEFAULT_COMPACT_WEIGHTS
  return weights.flatMap((weight, index) => index < 2
    ? [`minmax(${MIN_COMPACT_COLUMN_WIDTH}px,${weight.toFixed(3)}fr)`, '6px']
    : [`minmax(${MIN_COMPACT_COLUMN_WIDTH}px,${weight.toFixed(3)}fr)`]).join(' ')
}
