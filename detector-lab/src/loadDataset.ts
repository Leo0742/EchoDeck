import { readFile } from 'node:fs/promises'
import type { DatasetRow } from './types'

function validateRow(value: unknown, lineNumber: number): DatasetRow {
  if (!value || typeof value !== 'object') throw new Error(`Dataset line ${lineNumber}: expected a JSON object`)
  const row = value as Record<string, unknown>
  const requiredStrings = ['id', 'dialogueId', 'speaker', 'text', 'kind', 'topic'] as const
  for (const field of requiredStrings) {
    if (typeof row[field] !== 'string') throw new Error(`Dataset line ${lineNumber}: ${field} must be a string`)
  }
  if (!Number.isInteger(row.turnIndex)) throw new Error(`Dataset line ${lineNumber}: turnIndex must be an integer`)
  if (typeof row.expectedQuestion !== 'boolean') throw new Error(`Dataset line ${lineNumber}: expectedQuestion must be a boolean`)
  for (const field of ['requiresContext', 'hasTextContext', 'hasVisualContext'] as const) {
    if (row[field] !== undefined && typeof row[field] !== 'boolean') {
      throw new Error(`Dataset line ${lineNumber}: ${field} must be a boolean when present`)
    }
  }
  return value as DatasetRow
}

export function parseDatasetJsonl(content: string): DatasetRow[] {
  const rows: DatasetRow[] = []
  content.split(/\r?\n/u).forEach((line, index) => {
    if (!line.trim()) return
    let parsed: unknown
    try {
      parsed = JSON.parse(line)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      throw new Error(`Dataset line ${index + 1}: malformed JSON (${message})`)
    }
    rows.push(validateRow(parsed, index + 1))
  })
  return rows
}

export async function loadDataset(path: string) {
  return parseDatasetJsonl(await readFile(path, 'utf8'))
}
