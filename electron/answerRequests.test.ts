import { describe, expect, it } from 'vitest'
import { buildPolzaRequestBody, buildYandexRequestBody, retryReasoningMode } from './answerRequests'

const options = {
  model: 'test/model',
  prompt: 'What is a closure?',
  systemInstruction: 'Give 2-3 short sentences. No long explanations.',
  maxTokens: 120,
  temperature: 0.2
}

describe('answer request generation', () => {
  it('sends low reasoning for GPT-5.4 Mini without disabling it', () => {
    const body = buildPolzaRequestBody({ ...options, model: 'openai/gpt-5.4-mini' }, 'low')
    expect(body.reasoning).toEqual({ effort: 'low' })
    expect(body.reasoning).not.toMatchObject({ enabled: false })
    expect(body.max_tokens).toBe(120)
    expect(body.temperature).toBe(0.2)
  })

  it('omits reasoning for Qwen3 Max unless explicitly configured', () => {
    const omitted = buildPolzaRequestBody({ ...options, model: 'qwen/qwen3-max' }, 'omit')
    expect(omitted).not.toHaveProperty('reasoning')

    const explicit = buildPolzaRequestBody({ ...options, model: 'qwen/qwen3-max' }, 'high')
    expect(explicit.reasoning).toEqual({ effort: 'high' })
  })

  it('never adds Polza reasoning parameters to Yandex requests', () => {
    const body = buildYandexRequestBody({ ...options, model: 'gpt://folder/model/latest' })
    expect(body).not.toHaveProperty('reasoning')
    expect(body).not.toHaveProperty('reasoning_effort')
  })

  it('retries omitted reasoning exactly once with low when it is mandatory', () => {
    expect(retryReasoningMode('omit', 'Reasoning is mandatory for this endpoint')).toBe('low')
    expect(retryReasoningMode('low', 'Reasoning is mandatory for this endpoint')).toBeNull()
    expect(retryReasoningMode('omit', 'Temporary provider error')).toBeNull()
  })
})
