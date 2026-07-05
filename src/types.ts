export type AppStatus = 'idle' | 'listening' | 'reconnecting' | 'error'

export type ProviderId = string
export type AnswerProvider = 'yandex' | 'polza'
export type ReasoningMode = 'omit' | 'low' | 'medium' | 'high' | 'disabled'
export type AnswerStatus = 'idle' | 'loading' | 'streaming' | 'done' | 'error'
export type AnswerErrorKind = 'timeout' | 'error'
export type AskSource = 'auto-partial' | 'auto-final' | 'manual' | 'transcript'
export type QuestionSource = 'partial' | 'final' | 'manual'
export type QuestionLanguage = 'ru' | 'en' | 'auto'
export type AnswerLanguageMode = 'auto' | 'ru' | 'en'
export type VisualStatus = 'idle' | 'capturing' | 'sending' | 'streaming' | 'complete' | 'error'
export type VisualAskSource = 'button' | 'global-shortcut'
export type VisualRequestSource = VisualAskSource | 'follow-up'
export type VisualOperation = 'initial' | 'follow-up'
export type VisualFollowUpSource = 'typed' | 'voice'

export interface TranscriptSegment {
  id: string
  timestampStart: number
  timestampEnd?: number
  text: string
}

export interface PartialTranscript {
  timestamp: number
  text: string
}

export interface SafeConfig {
  answerHotkey: string
  transcriptWindowSeconds: number
  sampleRate: number
  language: string
  answerLanguageMode: AnswerLanguageMode
  autoAnswer: boolean
  autoAnswerOnPartial: boolean
  autoAnswerDebounceMs: number
  autoAnswerContextSeconds: number
  autoAnswerMinChars: number
  autoAnswerCooldownMs: number
  answerProviderFirstTokenTimeoutMs: number
  answerModels: AnswerModel[]
  textContext: TextContextSafeConfig
  vision: VisualSafeConfig
  ui: UiPreferences
  compactShortcut: string
  compactShortcutFallback: string
  compactShortcutDiagnostic?: VisualShortcutDiagnostic
  stealthShortcut: string
  missing: string[]
}

export interface UiPreferences {
  compactMode: boolean
  compactModeEnabledDefault: boolean
  compactWindowWidth: number
  compactWindowHeight: number
  compactShowVisualThumbnail: boolean
  compactFontSize: number
  showCompactButton: boolean
  expandedVisualDefault: boolean
  showTranscriptDefault: boolean
  showBenchmarkButton: boolean
  answerFontSize: number
  transcriptFontSize: number
  darkMode: boolean
  transcriptDefaultExpanded: boolean
  visualPreviewDefaultExpanded: boolean
  showVisualDebugPanel: boolean
  rememberLayout: boolean
  questionCardDetailsDefault: boolean
  showTextContextInline: boolean
}

export type SettingValue = string | number | boolean
export type SettingKind = 'text' | 'secret' | 'number' | 'boolean' | 'select'

export interface SettingsField {
  key: string
  label: string
  kind: SettingKind
  value?: SettingValue
  defaultValue?: SettingValue
  configured?: boolean
  description?: string
  required?: boolean
  restartRequired: boolean
  min?: number
  max?: number
  step?: number
  options?: Array<{ label: string; value: string }>
  advanced?: boolean
}

export interface SettingsGroup {
  id: string
  label: string
  description: string
  fields: SettingsField[]
}

export interface SettingsSnapshot {
  target: string
  groups: SettingsGroup[]
}

export interface SettingsSaveResult {
  ok: boolean
  restartRequired?: boolean
  errors?: Record<string, string>
  error?: string
}

export interface TextContextSafeConfig {
  enabled: boolean
  mode: 'custom'
  maxTurns: number
  maxChars: number
  autoSummary: boolean
  debugEnabled: boolean
  newTopicShortcut: string
  newTopicShortcutDiagnostic?: VisualShortcutDiagnostic
}

export interface TextSessionTurn {
  id: string
  role: 'user' | 'assistant'
  text: string
  modelLabel?: string
  timestamp: string
}

export interface TextSessionView {
  id: string
  createdAt: string
  updatedAt: string
  topicTitle?: string
  turns: TextSessionTurn[]
}

export interface TextContextSnapshot {
  enabled: boolean
  session?: TextSessionView
  compactContext: string
  turnCount: number
  charCount: number
}

export interface TextContextEvent {
  snapshot: TextContextSnapshot
  cleared?: boolean
}

export interface VisualSafeConfig {
  model: string
  modelLabel: string
  timeoutMs: number
  screenshotMaxWidth: number
  hideAppBeforeCapture: boolean
  captureHideDelayMs: number
  debugEnabled: boolean
  followUpEnabled: boolean
  followUpHistoryTurns: number
  followUpMaxContextChars: number
  voiceFollowUpEnabled: boolean
  voiceFollowUpWindowSeconds: number
  voiceFollowUpShortcut: string
  voiceFollowUpShortcutDiagnostic?: VisualShortcutDiagnostic
  shortcut: string
  shortcutFallback: string
  shortcutDiagnostic?: VisualShortcutDiagnostic
}

export interface VisualShortcutDiagnostic {
  configuredShortcut: string
  registeredShortcut: string
  fallbackUsed: boolean
  registrationError?: string
}

export interface AnswerModel {
  slot: number
  id: ProviderId
  label: string
  provider: AnswerProvider
  modelUriEnv?: string
  model?: string
  enabled: boolean
  reasoning: ReasoningMode
}

export type SttEvent =
  | { type: 'status'; status: AppStatus; message?: string }
  | { type: 'partial'; partial: PartialTranscript | null }
  | { type: 'final'; segment: TranscriptSegment }
  | { type: 'error'; message: string }

export type AnswerEvent =
  | { provider: ProviderId; type: 'status'; status: AnswerStatus }
  | { provider: ProviderId; type: 'chunk'; text: string }
  | { provider: ProviderId; type: 'error'; message: string; kind: AnswerErrorKind }

export interface AskRequest {
  source: AskSource
  text: string
  questionText?: string
  recentContext?: string
  rawSttSnippet?: string
  language?: QuestionLanguage
  confidence?: number
  benchmarkMode?: boolean
}

export interface SentContext extends AskRequest {
  sentAt: number
  requestStartedAt?: number
}

export interface QuestionDetection {
  detected: boolean
  confidence: number
  language: QuestionLanguage
  source: QuestionSource
  questionText: string
  recentContext: string
  rawSttSnippet: string
  detectedAt: number
  reason?: string
}

export interface VisualAnswerRequest {
  source: VisualAskSource
  detectedQuestion?: string
  recentContext?: string
  manualQuestion?: string
}

export interface VisualRequestDebug {
  model: string
  modelLabel: string
  timestamp: string
  source: VisualRequestSource
  imageAttached: boolean
  imageMime: string
  imageDataUrlPrefix: string
  imageDataUrlLength: number
  previewPresent: boolean
  detectedQuestion: string
  recentContext: string
  manualQuestion: string
  textPromptChars: number
  maxTokens: number
  temperature: number
  visualSessionId: string
  followUpEnabled: boolean
  turnCount: number
  usingPreviousScreenshot: boolean
  historyTurnsSent: number
  latestFollowUpQuestion: string
}

export interface VisualConversationTurn {
  id: string
  role: 'user' | 'assistant'
  text: string
  timestamp: string
  source?: VisualFollowUpSource | 'initial'
}

export interface VisualSessionView {
  id: string
  createdAt: string
  hasScreenshot: boolean
  turns: VisualConversationTurn[]
}

export interface VisualFollowUpRequest {
  question: string
  source?: VisualFollowUpSource
}

export interface VisualAnswerContext {
  detectedQuestion: string
  recentContext: string
  manualQuestion: string
  capturedAt: number
}

export interface ScreenCaptureDiagnostic {
  ok: boolean
  permissionStatus: string
  sourceCount: number
  hasUsableThumbnail: boolean
  appName: string
  execPathBaseName: string
  error?: string
}

export type VisualAnswerEvent =
  | { type: 'status'; status: Exclude<VisualStatus, 'error'>; operation?: VisualOperation; screenshotPreview?: string; context?: VisualAnswerContext; requestDebug?: VisualRequestDebug; session?: VisualSessionView }
  | { type: 'chunk'; text: string; turnId?: string }
  | { type: 'error'; message: string; kind: 'permission' | 'timeout' | 'provider' | 'capture'; diagnostic?: ScreenCaptureDiagnostic }

export interface EchoDeckApi {
  getConfig: () => Promise<SafeConfig>
  getSettings: () => Promise<SettingsSnapshot>
  saveSettings: (values: Record<string, SettingValue>) => Promise<SettingsSaveResult>
  revealSettingSecret: (key: string) => Promise<{ ok: boolean; value?: string; error?: string }>
  copySettingSecret: (key: string) => Promise<{ ok: boolean; error?: string }>
  requestMicrophone: () => Promise<boolean>
  startTranscription: () => Promise<{ ok: boolean; error?: string }>
  stopTranscription: () => Promise<void>
  sendAudio: (pcm: ArrayBuffer) => void
  copyText: (text: string) => Promise<void>
  setCompactMode: (active: boolean) => Promise<{ ok: boolean; error?: string }>
  onCompactModeShortcut: (callback: () => void) => () => void
  ask: (request: AskRequest) => Promise<{ ok: boolean; error?: string }>
  getTextContext: () => Promise<TextContextSnapshot>
  newTextTopic: () => Promise<{ ok: boolean; error?: string }>
  askScreen: (request: VisualAnswerRequest) => Promise<{ ok: boolean; error?: string }>
  followUpVisual: (request: VisualFollowUpRequest) => Promise<{ ok: boolean; error?: string }>
  cancelVisualAnswer: () => Promise<void>
  openScreenRecordingSettings: () => Promise<{ ok: boolean; error?: string }>
  getStealth: () => Promise<boolean>
  toggleStealth: () => Promise<boolean>
  onStealthToggle: (callback: (active: boolean) => void) => () => void
  onVisualAskScreenShortcut: (callback: () => void) => () => void
  onVisualVoiceFollowUpShortcut: (callback: () => void) => () => void
  onSttEvent: (callback: (event: SttEvent) => void) => () => void
  onAnswerEvent: (callback: (event: AnswerEvent) => void) => () => void
  onTextContextEvent: (callback: (event: TextContextEvent) => void) => () => void
  onVisualAnswerEvent: (callback: (event: VisualAnswerEvent) => void) => () => void
}
