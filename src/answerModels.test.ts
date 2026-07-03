import { describe, expect, it } from 'vitest'
import { buildAnswerModels, modelsForMode } from './answerModels'

describe('answer model slots', () => {
  it('defaults normal mode to three enabled columns', () => {
    const models = buildAnswerModels({})
    expect(modelsForMode(models, false).map((model) => model.id)).toEqual([
      'yandex-pro',
      'yandex-lite',
      'polza-qwen3-max'
    ])
  })

  it('keeps GPT-5.4 Mini benchmark-only with low reasoning', () => {
    const model = buildAnswerModels({})[3]
    expect(model).toMatchObject({
      label: 'Polza GPT-5.4 Mini',
      model: 'openai/gpt-5.4-mini',
      reasoning: 'low',
      enabled: false
    })
    expect(buildAnswerModels({}).some((item) => item.model === 'openai/gpt-5-mini')).toBe(false)
  })

  it('runs all six slots in benchmark mode', () => {
    const models = buildAnswerModels({})
    expect(modelsForMode(models, true)).toHaveLength(6)
    expect(modelsForMode(models, true).map((model) => model.id)).toContain('yandex-lite')
  })

  it('applies provider, label, model and enabled overrides per slot', () => {
    const models = buildAnswerModels({
      ANSWER_MODEL_2_PROVIDER: 'polza',
      ANSWER_MODEL_2_LABEL: 'Fast test model',
      ANSWER_MODEL_2_MODEL: 'vendor/test-model',
      ANSWER_MODEL_2_ENABLED: 'false',
      ANSWER_MODEL_4_ENABLED: 'true'
    })

    expect(models[1]).toMatchObject({
      id: 'yandex-lite',
      label: 'Fast test model',
      provider: 'polza',
      model: 'vendor/test-model',
      enabled: false
    })
    expect(modelsForMode(models, false).map((model) => model.id)).toEqual([
      'yandex-pro',
      'polza-qwen3-max',
      'polza-gpt54-mini'
    ])
  })

  it('defaults other Polza models to omitted reasoning and honors explicit modes', () => {
    const defaults = buildAnswerModels({})
    expect(defaults[2].reasoning).toBe('omit')

    const configured = buildAnswerModels({ ANSWER_MODEL_3_REASONING: 'medium' })
    expect(configured[2].reasoning).toBe('medium')
  })

  it('keeps Step 3.7 Flash benchmark-only by default', () => {
    expect(buildAnswerModels({})[5]).toMatchObject({
      model: 'stepfun/step-3.7-flash',
      enabled: false,
      reasoning: 'omit'
    })
  })
})
