import type { ReasoningMode } from '../src/types'

interface RequestOptions {
  model: string
  prompt: string
  systemInstruction: string
  maxTokens: number
  temperature: number
}

export function buildYandexRequestBody(options: RequestOptions) {
  return {
    model: options.model,
    instructions: options.systemInstruction,
    input: options.prompt,
    stream: true,
    store: false,
    temperature: options.temperature,
    max_output_tokens: options.maxTokens,
    stream_options: { include_obfuscation: false }
  }
}

export function buildPolzaRequestBody(options: RequestOptions, reasoningMode: ReasoningMode) {
  const body: Record<string, unknown> = {
    model: options.model,
    stream: true,
    max_tokens: options.maxTokens,
    temperature: options.temperature,
    messages: [
      { role: 'system', content: options.systemInstruction },
      { role: 'user', content: options.prompt }
    ]
  }

  if (reasoningMode === 'disabled') body.reasoning = { enabled: false }
  else if (reasoningMode !== 'omit') body.reasoning = { effort: reasoningMode }

  return body
}

export function reasoningIsMandatory(message: string) {
  const normalized = message.toLowerCase()
  return normalized.includes('reasoning') && (normalized.includes('mandatory') || normalized.includes('required'))
}

export function retryReasoningMode(currentMode: ReasoningMode, errorMessage: string): ReasoningMode | null {
  return currentMode === 'omit' && reasoningIsMandatory(errorMessage) ? 'low' : null
}
