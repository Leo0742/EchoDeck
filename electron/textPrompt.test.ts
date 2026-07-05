import { describe, expect, it } from 'vitest'
import { buildTextSystemInstruction, buildTextUserPrompt, JUNIOR_PYTHON_INTERVIEW_CONTEXT } from './textPrompt'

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

  it('shares the Junior Python interview context with every text provider', () => {
    const system = buildTextSystemInstruction('auto')
    expect(system).toContain(JUNIOR_PYTHON_INTERVIEW_CONTEXT)
    expect(system).toContain('noisy speech-to-text')
    expect(system).toContain('Russian, English, mixed language')
    expect(system).toContain('Junior-level explanation')
    expect(system).toContain('GIL, FastAPI, Pydantic, SQLAlchemy, Alembic, pytest, NumPy, PyTorch')
    expect(system).toContain('PostgreSQL, Redis, Docker, Kubernetes, JWT, and OAuth')
  })

  it('preserves the raw question and recent transcript verbatim in the user prompt', () => {
    const rawQuestion = 'ну а джил в пайтоне почему мешает потокам???'
    const rawTranscript = 'Interviewer: фаст апи...  candidate: эээ, не уверен.'
    const prompt = buildTextUserPrompt({
      request: { source: 'transcript', text: rawQuestion, questionText: rawQuestion, recentContext: rawTranscript },
      compactTextContext: '',
      contextEnabled: false
    })
    expect(prompt).toContain(rawQuestion)
    expect(prompt).toContain(rawTranscript)
  })

  it('keeps answers concise by default while allowing useful structure and code', () => {
    const system = buildTextSystemInstruction('auto')
    expect(system).not.toContain('2-4 short sentences')
    expect(system).toContain('Be concise by default.')
    expect(system).toContain('code, an example, steps, debugging, or comparison')
    expect(system).toContain('fenced code block')
    expect(system).toContain('practical and easy to say aloud')
    expect(system).toContain('Junior Python Developer interview')
    expect(system).toContain('noisy speech-to-text')
  })
})
