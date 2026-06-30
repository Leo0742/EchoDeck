import { describe, expect, it } from 'vitest'
import { parseSseBlock } from './sse'

describe('parseSseBlock', () => {
  it('parses multi-line SSE data and event names', () => {
    expect(parseSseBlock('event: message\ndata: one\ndata: two')).toEqual({ event: 'message', data: 'one\ntwo' })
  })

  it('ignores comments and empty blocks', () => {
    expect(parseSseBlock(': keepalive')).toBeNull()
  })
})
