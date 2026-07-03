import { describe, expect, it } from 'vitest'
import { buildTextSystemInstruction, buildTextUserPrompt } from './textPrompt'

const request = {
  source: 'manual' as const,
  text: 'What are the pros and cons of this?',
  questionText: 'What are the pros and cons of this?',
  recentContext: 'The interviewer asked a follow-up.'
}

describe('text answer prompt', () => {
  it('includes compact context and prioritizes the latest question', () => {
    const prompt = buildTextUserPrompt({
      request,
      compactTextContext: 'User: Explain dependency injection.\n\nAssistant: It supplies dependencies externally.',
      contextEnabled: true
    })
    expect(prompt).toContain('Current topic context:')
    expect(prompt).toContain('It supplies dependencies externally.')
    expect(prompt).toContain('Latest question:')
    expect(prompt).toContain(request.questionText)
    expect(prompt).toContain('Answer the latest question.')
    expect(buildTextSystemInstruction()).toContain('The latest question has priority')
  })

  it('omits topic context when disabled', () => {
    const prompt = buildTextUserPrompt({ request, compactTextContext: 'PRIVATE OLD CONTEXT', contextEnabled: false })
    expect(prompt).not.toContain('Current topic context:')
    expect(prompt).not.toContain('PRIVATE OLD CONTEXT')
    expect(prompt).toContain(request.questionText)
  })

  it('applies predictable answer language modes without overriding explicit requests', () => {
    expect(buildTextSystemInstruction('ru')).toContain('Answer in Russian unless the latest user question explicitly asks for another language.')
    expect(buildTextSystemInstruction('en')).toContain('Answer in clear, simple English unless the latest user question explicitly asks for another language.')
    expect(buildTextSystemInstruction('auto')).toContain('Use the language of the latest clear question.')
  })
})
