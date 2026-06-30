import { describe, expect, it } from 'vitest'
import { resolveWorkletUrl } from './audio'

describe('resolveWorkletUrl', () => {
  it('resolves next to the packaged Electron renderer', () => {
    expect(
      resolveWorkletUrl('file:///Applications/EchoDeck.app/Contents/Resources/app.asar/out/renderer/index.html')
    ).toBe('file:///Applications/EchoDeck.app/Contents/Resources/app.asar/out/renderer/pcm-worklet.js')
  })

  it('continues to resolve from the development server', () => {
    expect(resolveWorkletUrl('http://127.0.0.1:5173/')).toBe('http://127.0.0.1:5173/pcm-worklet.js')
  })
})
