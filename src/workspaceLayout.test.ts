import { describe, expect, it, vi } from 'vitest'
import { loadWorkspaceWidths, resetWorkspaceWidths, saveWorkspaceWidths, WORKSPACE_LAYOUT_STORAGE_KEY, workspaceGridTemplate } from './workspaceLayout'

describe('workspace layout persistence', () => {
  it('stores and restores four safe column widths', () => {
    const values = new Map<string, string>()
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) }
    saveWorkspaceWidths(storage, [300, 320, 340, 420])
    expect(loadWorkspaceWidths(storage)).toEqual([300, 320, 340, 420])
  })

  it('rejects invalid values, clamps narrow columns, and resets', () => {
    expect(loadWorkspaceWidths({ getItem: () => 'bad json' })).toBeNull()
    const removeItem = vi.fn()
    resetWorkspaceWidths({ removeItem })
    expect(removeItem).toHaveBeenCalledWith(WORKSPACE_LAYOUT_STORAGE_KEY)
    const stored = { getItem: () => '[10,280,300,400]' }
    expect(loadWorkspaceWidths(stored)?.[0]).toBe(260)
  })

  it('restores saved widths as responsive proportions instead of fixed pixels', () => {
    const template = workspaceGridTemplate([300, 320, 340, 420])
    expect(template).toContain('fr')
    expect(template).not.toContain('300px')
    expect(template).toContain('minmax(280px,')
  })

  it('uses three wider text tracks and a slightly narrower visual track by default', () => {
    expect(workspaceGridTemplate(null)).toBe('minmax(260px,1.000fr) 6px minmax(260px,1.000fr) 6px minmax(260px,1.000fr) 6px minmax(280px,0.900fr)')
  })
})
