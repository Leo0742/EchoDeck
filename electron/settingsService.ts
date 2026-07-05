import fs from 'node:fs'
import path from 'node:path'
import type { SettingValue, SettingsField, SettingsGroup, SettingsSaveResult, SettingsSnapshot } from '../src/types'

const field = (key: string, label: string, kind: SettingsField['kind'], defaultValue: SettingValue, description = '', extra: Partial<SettingsField> = {}): SettingsField => ({
  key, label, kind, defaultValue, description, restartRequired: true, ...extra
})

const modelDefaults = [
  { provider: 'yandex', label: 'YandexGPT 5.1 Pro', model: '', uri: 'YANDEX_GPT_PRO_MODEL_URI', reasoning: 'omit' },
  { provider: 'yandex', label: 'YandexGPT Lite', model: '', uri: 'YANDEX_GPT_LITE_MODEL_URI', reasoning: 'omit' },
  { provider: 'polza', label: 'Polza Qwen3 Max', model: 'qwen/qwen3-max', uri: '', reasoning: 'omit' },
  { provider: 'polza', label: 'Polza GPT-5.4 Mini', model: 'openai/gpt-5.4-mini', uri: '', reasoning: 'low' },
  { provider: 'polza', label: 'Polza GPT-4o Mini', model: 'openai/gpt-4o-mini', uri: '', reasoning: 'omit' },
  { provider: 'polza', label: 'Step 3.7 Flash', model: 'stepfun/step-3.7-flash', uri: '', reasoning: 'omit' }
]

const modelFields = (slot: number, benchmark: boolean): SettingsField[] => {
  const defaults = modelDefaults[slot - 1]
  return [
  field(`ANSWER_MODEL_${slot}_ENABLED`, benchmark ? 'Enabled in Normal mode' : 'Enabled', 'boolean', !benchmark),
  field(`ANSWER_MODEL_${slot}_PROVIDER`, 'Provider', 'select', defaults.provider, '', { options: [{ label: 'Yandex', value: 'yandex' }, { label: 'Polza', value: 'polza' }] }),
  field(`ANSWER_MODEL_${slot}_LABEL`, 'Label', 'text', defaults.label),
  field(`ANSWER_MODEL_${slot}_MODEL`, 'Polza model ID', 'text', defaults.model),
  field(`ANSWER_MODEL_${slot}_MODEL_URI_ENV`, 'Yandex model URI env key', 'text', defaults.uri),
  field(`ANSWER_MODEL_${slot}_REASONING`, 'Reasoning', 'select', defaults.reasoning, '', { advanced: true, options: ['omit', 'low', 'medium', 'high', 'disabled'].map((value) => ({ label: value, value })) })
  ]
}

export const settingsGroups: SettingsGroup[] = [
  {
    id: 'providers', label: 'API Providers', description: 'Credentials are masked and never returned in the normal settings payload.', fields: [
      field('YANDEX_API_KEY', 'Yandex API key', 'secret', ''),
      field('YANDEX_FOLDER_ID', 'Yandex folder ID', 'text', ''),
      field('POLZA_API_KEY', 'Polza API key', 'secret', ''),
      field('POLZA_BASE_URL', 'Polza base URL', 'text', 'https://polza.ai/api/v1')
    ]
  },
  {
    id: 'speech', label: 'STT / Speech', description: 'Live transcription input and language defaults.', fields: [
      field('YANDEX_STT_LANGUAGE', 'STT language', 'select', 'auto', '', { options: ['auto', 'en-US', 'ru-RU'].map((value) => ({ label: value, value })) }),
      field('YANDEX_STT_SAMPLE_RATE', 'Sample rate', 'number', 16000, '', { advanced: true, min: 8000, max: 48000, step: 1000 }),
      field('TRANSCRIPT_WINDOW_SECONDS', 'Recent transcript window', 'number', 15, '', { min: 5, max: 120 }),
      field('ANSWER_LANGUAGE_MODE', 'Answer language mode', 'select', 'auto', 'Controls normal and Visual answers. Explicit language requests still win.', { options: [{ label: 'Auto', value: 'auto' }, { label: 'Russian', value: 'ru' }, { label: 'English', value: 'en' }] }),
      field('AUTO_ANSWER', 'Auto Answer by default', 'boolean', true),
      field('AUTO_ANSWER_ON_PARTIAL', 'Detect partial speech', 'boolean', true, '', { advanced: true }),
      field('AUTO_ANSWER_DEBOUNCE_MS', 'Detection debounce (ms)', 'number', 400, '', { advanced: true, min: 100, max: 5000 }),
      field('AUTO_ANSWER_CONTEXT_SECONDS', 'Detection context (seconds)', 'number', 8, '', { advanced: true, min: 2, max: 120 })
    ]
  },
  {
    id: 'text-models', label: 'Text Models', description: 'The first three slots are the normal live-answer set.', fields: [
      ...modelFields(1, false), ...modelFields(2, false), ...modelFields(3, false),
      field('ANSWER_MAX_TOKENS', 'Answer max tokens', 'number', 120, '', { min: 32, max: 1000 }),
      field('ANSWER_TEMPERATURE', 'Temperature', 'number', 0.2, '', { advanced: true, min: 0, max: 2, step: 0.1 })
    ]
  },
  { id: 'benchmark-models', label: 'Benchmark Models', description: 'Experimental slots run only in Benchmark mode when disabled for Normal mode.', fields: [...modelFields(4, true), ...modelFields(5, true), ...modelFields(6, true)] },
  {
    id: 'text-context', label: 'Text Context', description: 'Context persists until New topic or app restart.', fields: [
      field('TEXT_CONTEXT_ENABLED', 'Enabled', 'boolean', true),
      field('TEXT_CONTEXT_MODE', 'Mode', 'select', 'custom', '', { options: [{ label: 'custom', value: 'custom' }] }),
      field('TEXT_CONTEXT_MAX_TURNS', 'Maximum turns', 'number', 999, '', { min: 1, max: 9999 }),
      field('TEXT_CONTEXT_MAX_CHARS', 'Maximum characters', 'number', 20000, '', { min: 1000, max: 100000 }),
      field('TEXT_CONTEXT_AUTO_SUMMARY', 'Automatic summary', 'boolean', false, '', { advanced: true }),
      field('TEXT_CONTEXT_DEBUG', 'Debug details', 'boolean', false, '', { advanced: true })
    ]
  },
  {
    id: 'visual', label: 'Visual Answer', description: 'One-shot screen capture and follow-up controls.', fields: [
      field('VISION_PROVIDER', 'Provider', 'select', 'polza', '', { options: [{ label: 'Polza', value: 'polza' }] }),
      field('VISION_MODEL', 'Model ID', 'text', 'openai/gpt-4o', '', { required: true }),
      field('VISION_MODEL_LABEL', 'Model label', 'text', 'Polza GPT-4o Vision'),
      field('VISION_MAX_TOKENS', 'Max tokens', 'number', 220, '', { min: 32, max: 2000 }),
      field('VISION_TEMPERATURE', 'Temperature', 'number', 0.2, '', { advanced: true, min: 0, max: 2, step: 0.1 }),
      field('VISION_TIMEOUT_MS', 'Timeout (ms)', 'number', 20000, '', { advanced: true, min: 1000, max: 120000 }),
      field('VISION_SCREENSHOT_MAX_WIDTH', 'Screenshot max width', 'number', 1600, '', { advanced: true, min: 640, max: 5120 }),
      field('VISION_HIDE_APP_BEFORE_CAPTURE', 'Hide EchoDeck before capture', 'boolean', true),
      field('VISION_CAPTURE_HIDE_DELAY_MS', 'Hide delay (ms)', 'number', 200, '', { advanced: true, min: 0, max: 2000 }),
      field('VISUAL_FOLLOWUP_ENABLED', 'Typed follow-up', 'boolean', true),
      field('VISION_VOICE_FOLLOWUP_ENABLED', 'Voice follow-up', 'boolean', true),
      field('VISUAL_DEBUG', 'Safe debug details', 'boolean', false, '', { advanced: true })
    ]
  },
  {
    id: 'hotkeys', label: 'Hotkeys', description: 'Electron accelerator strings; restart to re-register global shortcuts.', fields: [
      field('ANSWER_HOTKEY', 'Ask recent', 'text', 'H'),
      field('TEXT_CONTEXT_NEW_TOPIC_SHORTCUT', 'New topic', 'text', 'CommandOrControl+Shift+N'),
      field('VISION_GLOBAL_SHORTCUT', 'Ask Screen', 'text', 'CommandOrControl+Shift+S'),
      field('VISION_GLOBAL_SHORTCUT_FALLBACK', 'Ask Screen fallback', 'text', 'CommandOrControl+Option+S'),
      field('VISION_VOICE_FOLLOWUP_SHORTCUT', 'Visual voice follow-up', 'text', 'CommandOrControl+Shift+V'),
      field('COMPACT_GLOBAL_SHORTCUT', 'Compact Mode', 'text', 'CommandOrControl+Shift+C'),
      field('COMPACT_GLOBAL_SHORTCUT_FALLBACK', 'Compact Mode fallback', 'text', 'CommandOrControl+Option+C'),
      field('STEALTH_SHORTCUT', 'Stealth mode', 'text', 'CommandOrControl+Shift+D')
    ]
  },
  {
    id: 'ui', label: 'UI Preferences', description: 'Density, visibility, and readable type sizing.', fields: [
      field('COMPACT_MODE_ENABLED_DEFAULT', 'Start in Compact Mode', 'boolean', false, 'Opens the visible compact workspace after launch.'),
      field('COMPACT_WINDOW_WIDTH', 'Compact window width', 'number', 1000, 'Applied the next time EchoDeck starts.', { min: 720, max: 2560 }),
      field('COMPACT_WINDOW_HEIGHT', 'Compact window height', 'number', 560, 'Applied the next time EchoDeck starts.', { min: 420, max: 1600 }),
      field('COMPACT_SHOW_VISUAL_THUMBNAIL', 'Show visual thumbnail', 'boolean', true),
      field('COMPACT_FONT_SIZE', 'Compact answer font size', 'number', 14, '', { min: 12, max: 22 }),
      field('UI_SHOW_COMPACT_BUTTON', 'Show Compact toolbar button', 'boolean', true, 'The shortcut and More menu remain available when hidden.'),
      field('UI_COMPACT_MODE', 'Dense full UI spacing', 'boolean', true, 'Legacy density preference for the full workspace.'),
      field('UI_EXPANDED_VISUAL_DEFAULT', 'Expand Visual by default', 'boolean', false),
      field('UI_SHOW_TRANSCRIPT_DEFAULT', 'Show transcript by default', 'boolean', true),
      field('UI_SHOW_BENCHMARK_BUTTON', 'Show Benchmark in toolbar', 'boolean', false),
      field('UI_ANSWER_FONT_SIZE', 'Answer font size', 'number', 15, '', { min: 12, max: 22 }),
      field('UI_TRANSCRIPT_FONT_SIZE', 'Transcript font size', 'number', 13, '', { min: 11, max: 20 }),
      field('UI_DARK_MODE', 'Dark mode', 'boolean', true),
      field('UI_TRANSCRIPT_DEFAULT_EXPANDED', 'Expand transcript by default', 'boolean', false),
      field('UI_VISUAL_PREVIEW_DEFAULT_EXPANDED', 'Expand screenshot preview by default', 'boolean', false),
      field('UI_SHOW_VISUAL_DEBUG_PANEL', 'Show Visual debug panel', 'boolean', false),
      field('UI_REMEMBER_LAYOUT', 'Remember resized columns', 'boolean', true),
      field('UI_QUESTION_CARD_DETAILS_DEFAULT', 'Expand question details by default', 'boolean', false),
      field('UI_SHOW_TEXT_CONTEXT_INLINE', 'Show extra context counters inline', 'boolean', false)
    ]
  }
]

export function parseEnv(contents: string) {
  const values: Record<string, string> = {}
  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*)\s*$/)
    if (match) values[match[1]] = match[2]
  }
  return values
}

const displayValue = (field: SettingsField, raw: string | undefined): SettingValue | undefined => {
  if (field.kind === 'secret') return undefined
  const value = raw ?? String(field.defaultValue ?? '')
  if (field.kind === 'boolean') return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase())
  if (field.kind === 'number') return Number(value)
  return value
}

export function snapshotSettings(target: string, contents: string): SettingsSnapshot {
  const values = parseEnv(contents)
  return {
    target,
    groups: settingsGroups.map((group) => ({ ...group, fields: group.fields.map((item) => ({
      ...item,
      value: displayValue(item, values[item.key]),
      configured: item.kind === 'secret' ? Boolean(values[item.key]?.trim()) : undefined
    })) }))
  }
}

export function validateSettings(values: Record<string, SettingValue>): Record<string, string> {
  const errors: Record<string, string> = {}
  const schema = new Map(settingsGroups.flatMap((group) => group.fields).map((item) => [item.key, item]))
  for (const [key, value] of Object.entries(values)) {
    const item = schema.get(key)
    if (!item) { errors[key] = 'Unknown setting.'; continue }
    if (item.required && String(value).trim() === '') errors[key] = 'Required.'
    if (item.kind === 'number') {
      const number = Number(value)
      if (!Number.isFinite(number)) errors[key] = 'Enter a valid number.'
      else if (item.min !== undefined && number < item.min) errors[key] = `Minimum is ${item.min}.`
      else if (item.max !== undefined && number > item.max) errors[key] = `Maximum is ${item.max}.`
    }
  }
  for (let slot = 1; slot <= 6; slot += 1) {
    if (values[`ANSWER_MODEL_${slot}_ENABLED`] !== true) continue
    const provider = String(values[`ANSWER_MODEL_${slot}_PROVIDER`] ?? '')
    const modelKey = provider === 'yandex' ? `ANSWER_MODEL_${slot}_MODEL_URI_ENV` : `ANSWER_MODEL_${slot}_MODEL`
    if (!String(values[modelKey] ?? '').trim()) errors[modelKey] = provider === 'yandex' ? 'Enabled Yandex slots need a model URI env key.' : 'Enabled Polza slots need a model ID.'
  }
  return errors
}

export function updateEnv(contents: string, values: Record<string, SettingValue>) {
  const remaining = new Map(Object.entries(values).map(([key, value]) => [key, String(value)]))
  const lines = (contents ? contents.split(/\r?\n/) : []).map((line) => {
    const match = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=/)
    if (!match || !remaining.has(match[1])) return line
    const value = remaining.get(match[1])!
    remaining.delete(match[1])
    return `${match[1]}=${value}`
  })
  if (remaining.size) {
    if (lines.at(-1)?.trim()) lines.push('')
    for (const [key, value] of remaining) lines.push(`${key}=${value}`)
  }
  return `${lines.join('\n').replace(/\n+$/, '')}\n`
}

export class SettingsService {
  constructor(private readonly target: string) {}

  private read() { return fs.existsSync(this.target) ? fs.readFileSync(this.target, 'utf8') : '' }
  snapshot() { return snapshotSettings(this.target, this.read()) }
  revealSecret(key: string) {
    const secretKeys = new Set(settingsGroups.flatMap((group) => group.fields).filter((item) => item.kind === 'secret').map((item) => item.key))
    if (!secretKeys.has(key)) return { ok: false, error: 'Not a secret setting.' }
    return { ok: true, value: parseEnv(this.read())[key] ?? '' }
  }
  save(values: Record<string, SettingValue>): SettingsSaveResult {
    const errors = validateSettings(values)
    if (Object.keys(errors).length) return { ok: false, errors }
    const contents = this.read()
    fs.mkdirSync(path.dirname(this.target), { recursive: true })
    if (fs.existsSync(this.target)) fs.copyFileSync(this.target, `${this.target}.backup`)
    const temp = `${this.target}.tmp`
    fs.writeFileSync(temp, updateEnv(contents, values), { encoding: 'utf8', mode: 0o600 })
    fs.renameSync(temp, this.target)
    return { ok: true, restartRequired: true }
  }
}
