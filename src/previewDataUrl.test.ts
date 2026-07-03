import { describe, expect, it } from 'vitest'
import { normalizePreviewDataUrl } from './previewDataUrl'

describe('visual preview data URL', () => {
  it('preserves valid JPEG and PNG data URLs', () => {
    expect(normalizePreviewDataUrl('data:image/jpeg;base64,QUJDRA==')).toBe('data:image/jpeg;base64,QUJDRA==')
    expect(normalizePreviewDataUrl('data:image/png;base64,QUJDRA==')).toBe('data:image/png;base64,QUJDRA==')
  })

  it('converts raw base64 to a JPEG data URL', () => {
    expect(normalizePreviewDataUrl('QUJDRA==')).toBe('data:image/jpeg;base64,QUJDRA==')
  })

  it('rejects unsafe or malformed preview values', () => {
    expect(normalizePreviewDataUrl('javascript:alert(1)')).toBeUndefined()
    expect(normalizePreviewDataUrl('data:text/html;base64,QUJDRA==')).toBeUndefined()
  })
})
