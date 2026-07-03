export const WORKSPACE_LAYOUT_STORAGE_KEY = 'echodeck.live-workspace.columns.v1'
export const MIN_WORKSPACE_COLUMN_WIDTH = 260
const DEFAULT_WORKSPACE_WEIGHTS = [1, 1, 1, .9]
const WORKSPACE_MIN_WIDTHS = [260, 260, 260, 280]

export function normalizeWorkspaceWidths(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length !== 4) return null
  const widths = value.map(Number)
  if (widths.some((width) => !Number.isFinite(width))) return null
  return widths.map((width) => Math.max(MIN_WORKSPACE_COLUMN_WIDTH, Math.min(900, Math.round(width))))
}

export function loadWorkspaceWidths(storage: Pick<Storage, 'getItem'>): number[] | null {
  try { return normalizeWorkspaceWidths(JSON.parse(storage.getItem(WORKSPACE_LAYOUT_STORAGE_KEY) ?? 'null')) } catch { return null }
}

export function saveWorkspaceWidths(storage: Pick<Storage, 'setItem'>, widths: number[]) {
  const normalized = normalizeWorkspaceWidths(widths)
  if (normalized) storage.setItem(WORKSPACE_LAYOUT_STORAGE_KEY, JSON.stringify(normalized))
}

export function resetWorkspaceWidths(storage: Pick<Storage, 'removeItem'>) {
  storage.removeItem(WORKSPACE_LAYOUT_STORAGE_KEY)
}

export function workspaceGridTemplate(widths: number[] | null): string {
  const normalized = normalizeWorkspaceWidths(widths)
  const average = normalized ? normalized.reduce((sum, value) => sum + value, 0) / normalized.length : 1
  const weights = normalized
    ? normalized.map((width) => width / average)
    : DEFAULT_WORKSPACE_WEIGHTS
  return weights
    .flatMap((weight, index) => index < 3
      ? [`minmax(${WORKSPACE_MIN_WIDTHS[index]}px,${weight.toFixed(3)}fr)`, '6px']
      : [`minmax(${WORKSPACE_MIN_WIDTHS[index]}px,${weight.toFixed(3)}fr)`])
    .join(' ')
}
