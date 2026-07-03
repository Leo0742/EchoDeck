import type { AnswerModel, AnswerProvider, ReasoningMode } from './types'

interface AnswerModelDefaults {
  id: string
  label: string
  provider: AnswerProvider
  modelUriEnv?: string
  model?: string
  enabled: boolean
}

export const DEFAULT_ANSWER_MODELS: readonly AnswerModelDefaults[] = [
  { id: 'yandex-pro', label: 'YandexGPT 5.1 Pro', provider: 'yandex', modelUriEnv: 'YANDEX_GPT_PRO_MODEL_URI', enabled: true },
  { id: 'yandex-lite', label: 'YandexGPT Lite', provider: 'yandex', modelUriEnv: 'YANDEX_GPT_LITE_MODEL_URI', enabled: true },
  { id: 'polza-qwen3-max', label: 'Polza Qwen3 Max', provider: 'polza', model: 'qwen/qwen3-max', enabled: true },
  { id: 'polza-gpt54-mini', label: 'Polza GPT-5.4 Mini', provider: 'polza', model: 'openai/gpt-5.4-mini', enabled: false },
  { id: 'polza-gpt4o-mini', label: 'Polza GPT-4o Mini', provider: 'polza', model: 'openai/gpt-4o-mini', enabled: false },
  { id: 'polza-step-37-flash', label: 'Step 3.7 Flash', provider: 'polza', model: 'stepfun/step-3.7-flash', enabled: false }
]

const booleanValue = (value: string | undefined, fallback: boolean) => {
  if (value === undefined) return fallback
  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase())
}

const providerValue = (value: string | undefined, fallback: AnswerProvider): AnswerProvider => {
  const normalized = value?.trim().toLowerCase()
  return normalized === 'yandex' || normalized === 'polza' ? normalized : fallback
}

const reasoningValue = (value: string | undefined, fallback: ReasoningMode): ReasoningMode => {
  const normalized = value?.trim().toLowerCase()
  return normalized === 'omit' || normalized === 'low' || normalized === 'medium' || normalized === 'high' || normalized === 'disabled'
    ? normalized
    : fallback
}

export function buildAnswerModels(env: Record<string, string | undefined>): AnswerModel[] {
  return DEFAULT_ANSWER_MODELS.map((defaults, index) => {
    const prefix = `ANSWER_MODEL_${index + 1}`
    const provider = providerValue(env[`${prefix}_PROVIDER`], defaults.provider)
    const modelUriEnv = env[`${prefix}_MODEL_URI_ENV`]?.trim() || defaults.modelUriEnv
    const model = env[`${prefix}_MODEL`]?.trim() || defaults.model
    const defaultReasoning: ReasoningMode = provider === 'polza' && model === 'openai/gpt-5.4-mini' ? 'low' : 'omit'

    return {
      slot: index + 1,
      id: env[`${prefix}_ID`]?.trim() || defaults.id,
      label: env[`${prefix}_LABEL`]?.trim() || defaults.label,
      provider,
      modelUriEnv: provider === 'yandex' ? modelUriEnv : undefined,
      model: provider === 'polza' ? model : undefined,
      enabled: booleanValue(env[`${prefix}_ENABLED`], defaults.enabled),
      reasoning: provider === 'yandex' ? 'omit' : reasoningValue(env[`${prefix}_REASONING`], defaultReasoning)
    }
  })
}

export const modelsForMode = (models: AnswerModel[], benchmarkMode: boolean) =>
  benchmarkMode ? models : models.filter((model) => model.enabled)
