import { describe, expect, it, vi } from 'vitest'
import { COMPACT_WORKSPACE_LAYOUT_STORAGE_KEY, compactGridTemplate, loadCompactWidths, resetCompactWidths, resizeCompactPair, saveCompactWidths } from './compactWorkspaceLayout'
import { WORKSPACE_LAYOUT_STORAGE_KEY } from './workspaceLayout'

const storageFixture = () => {
  const values = new Map<string, string>()
  return {
    values,
    storage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key)
    }
  }
}

describe('compact workspace layout persistence', () => {
  it('stores and restores three compact widths as responsive proportions', () => {
    const { storage } = storageFixture()
    saveCompactWidths(storage, [260, 330, 390])
    expect(loadCompactWidths(storage)).toEqual([260, 330, 390])
    expect(compactGridTemplate(loadCompactWidths(storage))).toContain('fr')
    expect(compactGridTemplate(loadCompactWidths(storage))).not.toContain('330px')
  })

  it('uses a separate key from the full workspace', () => {
    expect(COMPACT_WORKSPACE_LAYOUT_STORAGE_KEY).not.toBe(WORKSPACE_LAYOUT_STORAGE_KEY)
  })

  it('resizes adjacent compact columns while preserving their total and minimum widths', () => {
    expect(resizeCompactPair([300, 320, 360], 0, 50)).toEqual([350, 270, 360])
    expect(resizeCompactPair([300, 320, 360], 1, 500)).toEqual([300, 460, 220])
  })

  it('resets compact layout without touching the saved full layout', () => {
    const { storage, values } = storageFixture()
    values.set(WORKSPACE_LAYOUT_STORAGE_KEY, '[300,320,340,420]')
    values.set(COMPACT_WORKSPACE_LAYOUT_STORAGE_KEY, '[260,330,390]')
    resetCompactWidths(storage)
    expect(values.get(COMPACT_WORKSPACE_LAYOUT_STORAGE_KEY)).toBeUndefined()
    expect(values.get(WORKSPACE_LAYOUT_STORAGE_KEY)).toBe('[300,320,340,420]')
  })

  it('rejects malformed values and clamps unusably narrow columns', () => {
    expect(loadCompactWidths({ getItem: () => 'broken' })).toBeNull()
    expect(loadCompactWidths({ getItem: () => '[10,240,300]' })).toEqual([220, 240, 300])
    const removeItem = vi.fn()
    resetCompactWidths({ removeItem })
    expect(removeItem).toHaveBeenCalledWith(COMPACT_WORKSPACE_LAYOUT_STORAGE_KEY)
  })
})
