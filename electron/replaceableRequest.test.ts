import { describe, expect, it } from 'vitest'
import { ReplaceableRequest } from './replaceableRequest'

describe('ReplaceableRequest', () => {
  it('aborts the previous visual request when Ask Screen is pressed again', () => {
    const requests = new ReplaceableRequest()
    const first = requests.replace()
    const second = requests.replace()

    expect(first.signal.aborted).toBe(true)
    expect(second.signal.aborted).toBe(false)
    requests.cancel()
    expect(second.signal.aborted).toBe(true)
  })
})
