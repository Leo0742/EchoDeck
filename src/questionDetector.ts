import type { PartialTranscript, QuestionDetection, QuestionLanguage, QuestionSource, TranscriptSegment } from './types'

const RU_TRIGGERS = [
  'что', 'как', 'почему', 'зачем', 'расскажите', 'объясните', 'имеете ли', 'работали ли',
  'можете ли', 'в чем разница', 'в чём разница', 'чем отличается', 'какой у вас опыт',
  'с какими технологиями', 'что будете проверять', 'почему мы должны', 'представьте что',
  'что вы будете делать', 'как бы вы', 'зачем нужен', 'для чего нужен', 'что такое',
  'чем вы занимались', 'объясни', 'расскажи', 'опиши', 'назови', 'приведи пример',
  'реши', 'плюсы и минусы', 'что дальше', 'что означает', 'что отвечает'
]

const EN_TRIGGERS = [
  'what', 'why', 'how', 'can you', 'could you', 'do you', 'have you', 'explain',
  'tell me', 'describe', 'difference between', 'what is the difference', 'how would you',
  'why should we', 'what would you check', 'do you have experience', 'have you worked with',
  'what is', 'why do', 'compare', 'give examples', 'pros and cons', 'solve this',
  'what is shown', 'explain the slide'
]

const STRONG_RU_PATTERNS = [
  'расскажите', 'расскажите пожалуйста', 'какой у вас опыт', 'с какими технологиями',
  'имеете ли вы опыт', 'работали ли вы', 'можете ли вы', 'объясните', 'в чем разница',
  'в чём разница', 'чем отличается', 'представьте что', 'представьте', 'что будете проверять',
  'что вы будете делать', 'почему мы должны', 'почему нам стоит', 'последний вопрос',
  'следующий вопрос', 'практический вопрос', 'практически вопрос', 'коммерческого опыта',
  'расскажи', 'объясни', 'опиши', 'назови', 'приведи пример', 'реши это', 'можешь решить'
]

const STRONG_EN_PATTERNS = [
  'can you explain', 'explain the difference', 'what is the difference', 'do you have experience',
  'have you worked with', 'what would you check', 'how would you', 'why should we',
  'tell me about', 'describe', 'you explain the difference', 'explain the difference between',
  'compare', 'give examples', 'solve this', 'explain the slide'
]

const NOISY_PATTERNS = [
  'you explain the difference', 'explain the difference between', 'практический вопрос',
  'практически вопрос', 'что будете проверять', 'какой у вас опыт',
  'технологиями вы уже работали', 'коммерческого опыта'
]

const ANSWER_LIKE = [
  'да у меня был опыт', 'у меня был опыт', 'я делал', 'я бы сначала', 'потому что',
  'я работал', 'у меня есть', 'нет', 'да', 'я в основном', 'также', 'ещё', 'еще',
  'сначала проверил', 'i worked', 'i have experience', 'i would check',
  'i would first', 'because', 'also', 'yes i have',
  'i would not', 'i would start', 'in my project', 'in our project', 'i used',
  'i have used', 'i worked with', 'my experience', 'the main idea is',
  'it is also important', 'first i would',
  'я бы не', 'я бы начал', 'я бы проверил', 'в моем проекте', 'в моём проекте',
  'я использовал', 'основная идея', 'сначала я бы', 'это стиль',
  'у меня был учебный пример', 'i think we should', 'i had a student project',
  'у меня был похожий случай', 'i had a similar case', 'i think', 'i think the issue',
  'i need to', 'я уже рассказал', 'i am going to', 'i already explained', 'the task said'
]

const STARTER_PATTERNS = [
  'расскажите пожалуйста', 'расскажите', 'объясните', 'имеете ли', 'работали ли',
  'можете ли', 'какой у вас опыт', 'с какими технологиями', 'представьте',
  'почему мы должны', 'почему нам стоит', 'что будете проверять', 'что вы будете делать',
  'последний вопрос', 'следующий вопрос', 'практический вопрос', 'практически вопрос',
  'can you explain', 'you explain the difference', 'explain the difference',
  'what is the difference', 'do you have experience', 'have you worked with',
  'what would you check', 'how would you', 'why should we', 'tell me about', 'describe',
  'расскажи', 'объясни', 'опиши', 'назови', 'приведи пример', 'реши', 'можешь решить',
  'compare', 'give examples', 'give an example', 'give me an example', 'show an example',
  'give example', 'give a short example', 'provide an example', 'name examples', 'list examples',
  'solve this', 'explain the slide'
]

const FILLER_OR_NOISE = new Set([
  'спасибо', 'окей', 'ок', 'да', 'нет', 'угу', 'ага', 'эм', 'мм', 'м', 'ну',
  'thanks', 'thank you', 'okay', 'ok', 'yes', 'no', 'yeah', 'uh', 'um',
  'громче', 'тише', 'музыка', 'can you hear me'
])

const FOLLOW_UP_PATTERNS = [
  /^(?:а\s+)?почему$/u,
  /^(?:а\s+)?зачем$/u,
  /^(?:а\s+)?как именно$/u,
  /^подробнее$/u,
  /^подробней$/u,
  /^(?:а\s+)?плюсы и минусы$/u,
  /^назови примеры$/u,
  /^что дальше$/u,
  /^и что с этим делать$/u,
  /^(?:а\s+)?в ч[её]м проблема$/u,
  /^and why$/u,
  /^give examples$/u,
  /^can you explain more$/u,
  /^what about (?:the )?pros and cons$/u,
  /^(?:а\s+)?(?:что|как) по (?:памяти|безопасности|производительности)$/u,
  /^(?:а\s+)?по (?:памяти|безопасности|производительности)$/u,
  /^(?:а\s+)?(?:память|безопасность|производительность)$/u,
  /^(?:а\s+)?(?:в проде|в продакшене) что бы (?:ты|вы) проверил(?:и)?$/u,
  /^что бы (?:ты|вы) проверил(?:и)? (?:в проде|в продакшене)$/u,
  /^what would you check in production$/u,
  /^what about (?:security|performance|memory)$/u,
  /^и как это проверить тестами$/u
]

const INTERVIEW_FRAME_PATTERNS = [
  /^давай обсудим .+ как (?:ты|вы) это объясн(?:ишь|ите)$/u,
  /^у тебя на проекте появляется .+ что ты делаешь первым делом$/u,
  /^в каких случаях .+ может быть плохим решением$/u
]

const MESSY_INTERVIEW_PATTERNS = [
  /^(?:окей\s+)?а вот с .+ как быть$/u,
  /^слушай а если .+/u,
  /^ну допустим у тебя .+/u,
  /^вот ты сказал .+ а .+/u,
  /^так а .+ почему .+/u,
  /^и как бы (?:ты|вы) .+/u,
  /^по .+ что бы (?:ты|вы) проверял(?:и)? первым/u,
  /^давай без теории .+/u,
  /^смотри пользователь говорит .+ твои действия$/u,
  /^а если (?:(?:в проде .+ отваливается)|(?:логов нет .+)|(?:.+ starts failing .+)|(?:.+ что (?:смотреть|дальше))|(?:.+ memory .+))$/u,
  /^give short пример .+/u,
  /^ну а почему .+/u,
  /^what would you do if .+/u,
  /^если .+ что смотреть$/u,
  /^if .+ what do you inspect$/u,
  /^let s say .+ starts getting slow in production$/u,
  /^что делать if .+/u,
  /^какой самый простой пример .+/u,
  /^где тут может .+/u,
  /^what happens if .+/u
]

const DIRECT_QUESTION_PATTERNS = [
  /^(?:а\s+)?(?:что|кто|где|когда|почему|зачем|как|какой|какая|какие|чем|в чем|в чём)(?:\s|$)/u,
  /^(?:what|who|where|when|why|how|which|can|could|would|do|does|is|are)\b/u,
  /(?:^|\s)(?:что такое|чем отличается|в чем разница|в чём разница)(?:\s|$)/u,
  /(?:^|\s)для чего нужен(?:о|а|ы)?(?:\s|$)/u,
  /(?:^|\s)что (?:вы )?будете (?:делать|проверять)(?:\s|$)/u,
  /\b(?:what is|difference between|pros and cons)\b/u
]

const IMPERATIVE_PATTERNS = [
  /(?:^|\s)(?:расскажи|расскажите|объясни|объясните|опиши|опишите|назови|назовите|приведи|приведите|сравни|сравните|реши|решите|покажи|покажите|представь|представьте)(?=\s|$)/u,
  /(?:^|\s)можешь решить(?:\s|$)/u,
  /\b(?:explain|describe|compare|solve|show|give examples|give example|give an example|give me an example|give a short example|show an example|provide an example|name examples|list examples|tell me)\b/u
]

const TECHNICAL_TOPIC_PATTERNS = [
  /\b(?:api|rest|graphql|python|typescript|javascript|java|docker|kubernetes|sql|nosql|postgresql|database|backend|frontend|server|cache|redis|kafka|microservice|http|tcp|git|linux|cloud|algorithm|architecture)\b/u,
  /(?:^|\s)(?:апи|пайтон|питон|пайтона|питона|тайпскрипт|джаваскрипт|джава|докер|кубернетес|база данных|базы данных|сервер|кэш|микросервис|алгоритм|архитектур[а-яё]*)(?=\s|$)/u
]

const VISUAL_TOPIC_PATTERNS = [
  /(?:^|\s)(?:диаграмм|схем|слайд|изображени|картин|задани|элемент)[а-яё]*(?=\s|$)/u,
  /\b(?:diagram|chart|slide|image|screenshot|task|element)\b/u
]

const VISUAL_DEICTIC_PATTERNS = [
  /^(?:объясни|опиши|реши) (?:это|тут|здесь)$/u,
  /^(?:что тут показано|какой правильный ответ)$/u,
  /^(?:explain|describe|solve) (?:this|it)$/u,
  /^(?:what is shown here|what does this mean)$/u
]

const HOUSEHOLD_NOISE_PATTERNS = [
  /(?:^|\s)(?:запекаем|готовим|жарим|варим)(?:\s|$).{0,30}(?:^|\s)(?:духовк|сковород|кастрюл)[а-яё]*(?=\s|$)/u,
  /(?:^|\s)(?:алиса|сири|маруся)(?:\s|$).{0,36}(?:^|\s)(?:включи|выключи|поставь|позвони)(?:\s|$)/u,
  /(?:^|\s)(?:включи|выключи)(?:\s|$).{0,24}(?:^|\s)музык[а-яё]*(?=\s|$)/u
]

const HOUSEHOLD_ASSISTANT_PATTERNS = [
  /\b(?:turn|switch) (?:on|off) .{0,30}\b(?:light|lights|lamp|lamps)\b/u,
  /\b(?:set|start|cancel|stop) .{0,24}\b(?:timer|alarm)\b/u,
  /\b(?:play|pause|stop) .{0,30}\b(?:music|song|podcast)\b/u,
  /^(?:call|text|message|remind)\b/u,
  /(?:^|\s)(?:включи|выключи) .{0,30}(?:свет|лампу|музыку)(?=\s|$)/u,
  /(?:^|\s)(?:поставь|запусти|останови|отмени) .{0,24}(?:таймер|будильник)(?=\s|$)/u,
  /(?:^|\s)(?:позвони|напомни|отправь сообщение)(?=\s|$)/u
]

const NON_QUESTION_STATEMENT_PATTERNS = [
  /^(?:сегодня мы обсуждаем|также важно|следующий раздел интервью|вопрос был про|на экране открыт)(?:\s|$)/u,
  /(?:^|\s)часто встречается в (?:backend|бэкенд)[ -]?проектах$/u,
  /^(?:the team uses|this slide mentions|the interviewer asked about|we have .+ left)\b/u
]

export interface QuestionCandidate {
  text: string
  rawSnippet: string
  confidence: number
  language: QuestionLanguage
  reason: string
}

export interface DetectQuestionInput {
  source: QuestionSource
  text: string
  segments?: TranscriptSegment[]
  partial?: PartialTranscript | null
  contextSeconds?: number
  minChars?: number
  now?: number
  hasTextContext?: boolean
  hasVisualContext?: boolean
}

export function normalizeObviousSttArtifacts(text: string) {
  return text
    .replace(/(^|\s)рест\s+ай\s+пи\s+ай(?=\s|$)/gi, '$1REST API')
    .replace(/(^|\s)ай\s+пи\s+ай(?=\s|$)/gi, '$1API')
    .replace(/(^|\s)граф\s+кюэ?л[ь]?(?=\s|$)/gi, '$1GraphQL')
    .replace(/(^|\s)фаст\s+(?:апи|эй\s+пи\s+ай)(?=\s|$)/gi, '$1FastAPI')
    .replace(/(^|\s)(?:джил|гил)(?=\s|$)/gi, '$1GIL')
    .replace(/(^|\s)фастэйпи(?=\s|$)/gi, '$1FastAPI')
    .replace(/(^|\s)(?:пайдентик|пидантик)(?=\s|$)/gi, '$1Pydantic')
    .replace(/(^|\s)(?:нампай|нумпай)(?=\s|$)/gi, '$1NumPy')
    .replace(/(^|\s)(?:пайторч|питорч)(?=\s|$)/gi, '$1PyTorch')
    .replace(/(^|\s)(?:асинкио|асинсио)(?=\s|$)/gi, '$1asyncio')
    .replace(/(^|\s)ивент\s+луп(?=\s|$)/gi, '$1event loop')
    .replace(/\s+/g, ' ')
    .trim()
}

export function normalizeForComparison(text: string) {
  return normalizeObviousSttArtifacts(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function fingerprintQuestion(text: string) {
  return normalizeForComparison(text)
}

function includesTrigger(lower: string, triggers: string[]) {
  return triggers.filter((trigger) => lower.includes(trigger))
}

function hasNear(lower: string, first: string, second: string, distance = 80) {
  const a = lower.indexOf(first)
  const b = lower.indexOf(second)
  return a !== -1 && b !== -1 && Math.abs(a - b) <= distance
}

function detectLanguage(text: string): QuestionLanguage {
  const cyrillic = (text.match(/\p{Script=Cyrillic}/gu) ?? []).length
  const latin = (text.match(/[A-Za-z]/g) ?? []).length
  if (cyrillic > latin * 1.4) return 'ru'
  if (latin > cyrillic * 1.4) return 'en'
  return 'auto'
}

function splitClauses(text: string) {
  return text
    .replace(/\s+/g, ' ')
    .replace(/\b(?:тогда|хорошо|отлично)\b/giu, '|')
    .replace(/\b(?:следующий вопрос|последний вопрос|практический вопрос|практически вопрос)\b/giu, '|$&')
    .split(/[?!。.!;,]|,|\||\n+/u)
    .map((part) => part.trim())
    .filter(Boolean)
}

function questionScore(text: string) {
  const lower = normalizeForComparison(text)
  const ruHits = includesTrigger(lower, RU_TRIGGERS)
  const enHits = includesTrigger(lower, EN_TRIGGERS)
  const strongRuHits = includesTrigger(lower, STRONG_RU_PATTERNS)
  const strongEnHits = includesTrigger(lower, STRONG_EN_PATTERNS)
  const noisyHits = includesTrigger(lower, NOISY_PATTERNS)
  const nearRestGraph = hasNear(lower, 'рест', 'граф') || hasNear(lower, 'rest', 'graph')
  const presentSlowBackend = lower.includes('представьте') && lower.includes('медленно') && lower.includes('отвечать')
  const answerLike = isCandidateAnswerLike(lower)
  const strongHits = strongRuHits.length + strongEnHits.length + noisyHits.length + (nearRestGraph ? 1 : 0) + (presentSlowBackend ? 1 : 0)
  const weakHits = ruHits.length + enHits.length
  const hasQuestionMark = text.includes('?')
  const tooShort = lower.length < 12
  const tooLong = lower.length > 300
  const answerPenalty = answerLike && strongHits === 0 ? 0.75 : answerLike ? 0.18 : 0
  const score = (strongHits * 0.34) + Math.min(0.36, weakHits * 0.1) + (hasQuestionMark ? 0.16 : 0) - answerPenalty - (tooLong ? 0.25 : 0)
  return {
    score: tooShort ? 0 : Math.max(0, Math.min(1, score)),
    reason: [...strongRuHits, ...strongEnHits, ...noisyHits, nearRestGraph ? 'rest/graph-near' : '', presentSlowBackend ? 'slow-backend' : '', hasQuestionMark ? '?' : ''].filter(Boolean).join(', '),
    strongHits,
    weakHits,
    answerLike
  }
}

function isCandidateAnswerLike(lower: string) {
  const normalized = lower.trim()
  return ANSWER_LIKE.some((phrase) => normalized === phrase || normalized.startsWith(`${phrase} `))
}

function isHouseholdAssistantCommand(text: string) {
  const normalized = normalizeForComparison(text)
  return HOUSEHOLD_ASSISTANT_PATTERNS.some((pattern) => pattern.test(normalized))
    || HOUSEHOLD_NOISE_PATTERNS.some((pattern) => pattern.test(normalized))
}

interface PromptClassification {
  detected: boolean
  confidence: number
  reason: string
}

const MEANINGLESS_WORDS = new Set([
  'а', 'и', 'но', 'или', 'же', 'ну', 'вот', 'это', 'этот', 'эта', 'the', 'a', 'an', 'and', 'or', 'but', 'please'
])

function meaningfulWordCount(text: string) {
  return normalizeForComparison(text)
    .split(' ')
    .filter((word) => word.length > 1 && !MEANINGLESS_WORDS.has(word))
    .length
}

function isRepeatedFiller(text: string) {
  const words = normalizeForComparison(text).split(' ').filter(Boolean)
  return words.length > 0 && words.length <= 3 && new Set(words).size === 1 && FILLER_OR_NOISE.has(words[0])
}

function matchesAny(text: string, patterns: RegExp[]) {
  return patterns.some((pattern) => pattern.test(text))
}

export function classifyInterviewPrompt(text: string, options: {
  source: QuestionSource
  hasTextContext?: boolean
  hasVisualContext?: boolean
}): PromptClassification {
  const normalized = normalizeForComparison(text)
  const followUpNormalized = normalized.replace(/^(?:(?:окей|ну|then|а вот)\s+)+/u, '')
  const promptNormalized = normalized.replace(/^(?:(?:окей|okay|ну|так|слушай|so|right)\s+)+/u, '')
  const wordCount = meaningfulWordCount(normalized)
  const hasContext = Boolean(options.hasTextContext || options.hasVisualContext)

  if (!normalized) return { detected: false, confidence: 0, reason: 'rejected-empty' }
  if (normalized === 'visual context active screenshot slide task') {
    return { detected: false, confidence: 0, reason: 'rejected-dataset-marker' }
  }
  if (FILLER_OR_NOISE.has(normalized) || isRepeatedFiller(normalized)) {
    return { detected: false, confidence: 0, reason: 'rejected-filler-noise' }
  }
  if (isHouseholdAssistantCommand(normalized)) {
    return { detected: false, confidence: 0, reason: 'rejected-household-command' }
  }
  if (isCandidateAnswerLike(normalized)) {
    return { detected: false, confidence: 0, reason: 'rejected-answer-like' }
  }
  if (matchesAny(normalized, NON_QUESTION_STATEMENT_PATTERNS)) {
    return { detected: false, confidence: 0, reason: 'rejected-statement-like' }
  }

  const adversarialContextualFollowUp = /^(?:а дальше|и что потом|а почему именно так|а в проде|а под нагрузкой|а как проверить|а как это объяснить проще|а тестами как|а мониторинг какой|а метрики какие|а где узкое место|а что с (?:памятью|безопасностью)|а что сказал бы тимлиду|what about (?:monitoring|tests)|which metrics|why exactly|what is the bottleneck|what if .+|and then)$/u.test(followUpNormalized)
  const contextualFollowUp = matchesAny(followUpNormalized, FOLLOW_UP_PATTERNS) || adversarialContextualFollowUp
  const conditionalFollowUp = /^а если(?:\s|$)/u.test(followUpNormalized)
  if ((contextualFollowUp || conditionalFollowUp) && hasContext) {
    return { detected: true, confidence: options.source === 'final' ? 0.86 : 0.8, reason: 'short-follow-up-with-context' }
  }
  if (contextualFollowUp) {
    return { detected: false, confidence: 0, reason: 'rejected-too-short-no-context' }
  }

  const visualDeictic = matchesAny(normalized, VISUAL_DEICTIC_PATTERNS)
  if (visualDeictic) {
    return options.hasVisualContext
      ? { detected: true, confidence: options.source === 'final' ? 0.9 : 0.84, reason: 'visual-follow-up' }
      : { detected: false, confidence: 0, reason: 'rejected-visual-follow-up-no-context' }
  }

  if (/^а это .+ что значит$/u.test(followUpNormalized)) {
    return options.hasVisualContext
      ? { detected: true, confidence: options.source === 'final' ? 0.9 : 0.84, reason: 'visual-follow-up' }
      : { detected: false, confidence: 0, reason: 'rejected-visual-follow-up-no-context' }
  }

  if (matchesAny(normalized, INTERVIEW_FRAME_PATTERNS)) {
    return { detected: true, confidence: options.source === 'final' ? 0.92 : 0.86, reason: 'interview-frame' }
  }

  if (/^допустим .+ что (?:проверишь|проверите|проверять) первым/u.test(normalized)) {
    return { detected: true, confidence: options.source === 'final' ? 0.9 : 0.84, reason: 'hypothetical-interview-frame' }
  }

  if (matchesAny(normalized, MESSY_INTERVIEW_PATTERNS) || matchesAny(promptNormalized, MESSY_INTERVIEW_PATTERNS)) {
    return { detected: true, confidence: options.source === 'final' ? 0.9 : 0.84, reason: 'messy-interview-frame' }
  }

  const directQuestion = matchesAny(normalized, DIRECT_QUESTION_PATTERNS)
    || text.includes('?') && wordCount >= 2
  if (directQuestion) {
    return { detected: true, confidence: options.source === 'final' ? 0.92 : 0.86, reason: 'direct-question' }
  }

  if (matchesAny(normalized, IMPERATIVE_PATTERNS)) {
    return { detected: true, confidence: options.source === 'final' ? 0.9 : 0.84, reason: 'imperative-explain' }
  }

  if (matchesAny(normalized, VISUAL_TOPIC_PATTERNS) && wordCount >= 3) {
    return { detected: true, confidence: options.source === 'final' ? 0.86 : 0.8, reason: 'visual-topic-prompt' }
  }

  if (matchesAny(normalized, TECHNICAL_TOPIC_PATTERNS) && wordCount >= 3) {
    return { detected: true, confidence: options.source === 'final' ? 0.82 : 0.76, reason: 'technical-topic' }
  }

  if (conditionalFollowUp || wordCount <= 2) {
    return { detected: false, confidence: 0, reason: 'rejected-too-short-no-context' }
  }
  return {
    detected: false,
    confidence: 0,
    reason: options.source === 'partial' ? 'waiting-final-transcript' : 'rejected-no-interview-signal'
  }
}

function clampCandidate(text: string) {
  const clean = text.trim()
  if (clean.length <= 300) return clean
  const lower = normalizeForComparison(clean)
  const allPatterns = [...STRONG_RU_PATTERNS, ...STRONG_EN_PATTERNS, ...NOISY_PATTERNS, ...RU_TRIGGERS, ...EN_TRIGGERS]
  const positions = allPatterns
    .map((pattern) => lower.lastIndexOf(pattern))
    .filter((position) => position >= 0)
  if (positions.length) {
    const start = Math.max(0, Math.max(...positions) - 40)
    return clean.slice(start, start + 300).trim()
  }
  return clean.slice(-300).trim()
}

function trimToQuestionStart(text: string) {
  const lowered = text.toLowerCase()
  const starters = [
    ...STARTER_PATTERNS
  ]
  const positions = starters
    .map((starter) => lowered.indexOf(starter))
    .filter((position) => position > 0)
  if (!positions.length) return text.trim()
  return text.slice(Math.min(...positions)).trim()
}

function buildCandidateWindows(clauses: string[]) {
  const windows: string[] = []
  for (let start = 0; start < clauses.length; start += 1) {
    let combined = ''
    for (let end = start; end < Math.min(clauses.length, start + 4); end += 1) {
      combined = [combined, clauses[end]].filter(Boolean).join(' ')
      if (combined.length >= 40 && combined.length <= 300) windows.push(combined)
    }
  }
  for (const clause of clauses) if (clause.length >= 12 && clause.length <= 300) windows.push(clause)
  return [...new Set(windows.map((window) => clampCandidate(trimToQuestionStart(window))))]
}

function starterCandidates(text: string) {
  const lowered = text.toLowerCase()
  const positions = STARTER_PATTERNS
    .flatMap((starter) => {
      const found: number[] = []
      let from = 0
      while (from < lowered.length) {
        const index = lowered.indexOf(starter, from)
        if (index === -1) break
        found.push(index)
        from = index + starter.length
      }
      return found
    })
    .filter((position, index, all) => all.indexOf(position) === index)
    .sort((a, b) => a - b)

  return positions.map((position, index) => {
    const nextStarter = positions[index + 1] ?? text.length
    const nextSoftSeparator = text.slice(position + 40).search(/\b(?:хорошо|отлично|тогда|следующий вопрос|последний вопрос|практический вопрос|практически вопрос)\b|[?!。.!]/iu)
    const separatorEnd = nextSoftSeparator >= 0 ? position + 40 + nextSoftSeparator : text.length
    const end = Math.min(nextStarter, separatorEnd, position + 300)
    return clampCandidate(trimToQuestionStart(text.slice(position, end)))
  }).filter((candidate) => candidate.length >= 12)
}

export function extractLatestQuestionCandidate(text: string, recentSegments: TranscriptSegment[] = []): QuestionCandidate | null {
  const cleaned = normalizeObviousSttArtifacts(text)
  const clauses = splitClauses(cleaned)
  const windows = [...starterCandidates(cleaned), ...buildCandidateWindows(clauses)]

  let best: { text: string; score: number; index: number; reason: string } | null = null
  windows.forEach((window, index) => {
    const { score, reason, strongHits, weakHits, answerLike } = questionScore(window)
    if (answerLike && strongHits === 0) return
    if (strongHits === 0 && weakHits === 0 && !window.includes('?')) return
    const recencyBoost = index / Math.max(1, windows.length) * 0.025
    const finalScore = score + recencyBoost
    if (
      !best
      || finalScore > best.score + 0.03
      || (Math.abs(finalScore - best.score) <= 0.03 && window.length > best.text.length && window.length <= 260)
    ) {
      best = { text: window, score: finalScore, index, reason }
    }
  })

  if (!best) {
    const wholeScore = questionScore(clampCandidate(cleaned))
    if (wholeScore.score < 0.48 || wholeScore.answerLike && wholeScore.strongHits === 0) return null
    best = { text: clampCandidate(cleaned), score: wholeScore.score, index: 0, reason: wholeScore.reason }
  }

  const candidateText = clampCandidate(trimToQuestionStart(best.text))
  const candidateLower = normalizeForComparison(candidateText)
  const wholeLower = normalizeForComparison(cleaned)
  const rawStart = wholeLower.indexOf(candidateLower.slice(0, Math.min(24, candidateLower.length)))
  const rawSnippet = rawStart >= 0
    ? cleaned.slice(Math.max(0, rawStart - 80), Math.min(cleaned.length, rawStart + candidateText.length + 120)).trim()
    : clampCandidate(cleaned)
  const contextPrefix = shouldIncludePreviousContext(candidateText, clauses)
  const expandedCandidate = expandIntroImperative(candidateText, cleaned)
  const finalText = contextPrefix ? clampCandidate(`${contextPrefix} ${expandedCandidate}`) : expandedCandidate
  const language = detectLanguage(finalText || recentSegments.at(-1)?.text || cleaned)

  return {
    text: finalText,
    rawSnippet,
    confidence: Math.max(0.5, Math.min(0.98, best.score)),
    language,
    reason: best.reason
  }
}

function shouldIncludePreviousContext(candidate: string, clauses: string[]) {
  const lower = normalizeForComparison(candidate)
  if (!(lower.includes('что будете проверять') || lower.includes('что вы будете проверять') || lower.includes('what would you check'))) return ''
  const index = clauses.findIndex((clause) => normalizeForComparison(clause).includes(lower.slice(0, Math.min(24, lower.length))))
  const previous = index > 0 ? clauses[index - 1] : ''
  const previousLower = normalizeForComparison(previous)
  if (previousLower.includes('представьте') || previousLower.includes('backend') || previousLower.includes('медленно')) return previous
  return ''
}

function expandIntroImperative(candidate: string, cleaned: string) {
  const candidateLower = normalizeForComparison(candidate)
  if (!(candidateLower.startsWith('какой у вас опыт') || candidateLower.startsWith('с какими технологиями'))) return candidate
  const cleanedLower = cleaned.toLowerCase()
  const candidateNeedle = candidate.toLowerCase().slice(0, Math.min(24, candidate.length))
  const candidateIndex = cleanedLower.indexOf(candidateNeedle)
  if (candidateIndex <= 0) return candidate
  const prefixStart = Math.max(0, candidateIndex - 100)
  const prefix = cleanedLower.slice(prefixStart, candidateIndex)
  const localTellIndex = Math.max(prefix.lastIndexOf('расскажите пожалуйста'), prefix.lastIndexOf('расскажите'))
  if (localTellIndex < 0) return candidate
  return clampCandidate(cleaned.slice(prefixStart + localTellIndex, candidateIndex + candidate.length))
}

function recentContext(segments: TranscriptSegment[] = [], partial: PartialTranscript | null = null, seconds = 8, now = Date.now()) {
  const cutoff = now - seconds * 1000
  const lines = segments
    .filter((segment) => (segment.timestampEnd ?? segment.timestampStart) >= cutoff)
    .slice(-2)
    .map((segment) => normalizeObviousSttArtifacts(segment.text))
    .filter(Boolean)
  if (partial?.text.trim()) lines.push(normalizeObviousSttArtifacts(partial.text))
  return lines.join('\n')
}

export function detectQuestion(input: DetectQuestionInput): QuestionDetection {
  const now = input.now ?? Date.now()
  const cleaned = normalizeObviousSttArtifacts(input.text)
  const wholeAnswerLike = input.source !== 'manual' && isCandidateAnswerLike(normalizeForComparison(cleaned))
  const extracted = input.source === 'manual'
    ? {
        text: clampCandidate(cleaned),
        rawSnippet: cleaned,
        confidence: 0.9,
        language: detectLanguage(cleaned),
        reason: 'manual'
      }
    : wholeAnswerLike ? null : extractLatestQuestionCandidate(cleaned, input.segments)
  let candidate = extracted?.text ?? clampCandidate(cleaned)
  const manualText = normalizeForComparison(candidate)
  let classification = input.source === 'manual'
    ? { detected: Boolean(manualText), confidence: manualText ? 0.9 : 0, reason: manualText ? 'manual' : 'rejected-empty' }
    : classifyInterviewPrompt(candidate, {
        source: input.source,
        hasTextContext: input.hasTextContext,
        hasVisualContext: input.hasVisualContext
      })
  if (!classification.detected && input.source !== 'manual' && normalizeForComparison(candidate) !== normalizeForComparison(cleaned)) {
    const wholeClassification = classifyInterviewPrompt(cleaned, {
      source: input.source,
      hasTextContext: input.hasTextContext,
      hasVisualContext: input.hasVisualContext
    })
    if (wholeClassification.detected) {
      candidate = clampCandidate(cleaned)
      classification = wholeClassification
    }
  }
  const lower = normalizeForComparison(candidate)
  const ruHits = includesTrigger(lower, RU_TRIGGERS)
  const enHits = includesTrigger(lower, EN_TRIGGERS)
  const detected = classification.detected
  const language = ruHits.length > enHits.length ? 'ru' : enHits.length > ruHits.length ? 'en' : detectLanguage(candidate)
  const confidence = detected
    ? Math.min(0.98, Math.max(classification.confidence, extracted?.confidence ?? 0))
    : 0

  return {
    detected,
    confidence,
    language,
    source: input.source,
    questionText: candidate,
    recentContext: recentContext(input.segments, input.partial, input.contextSeconds, now),
    rawSttSnippet: extracted?.rawSnippet ?? cleaned,
    detectedAt: now,
    reason: classification.reason
  }
}

export function questionSimilarity(a: string, b: string) {
  const aTokens = new Set(normalizeForComparison(a).split(' ').filter(Boolean))
  const bTokens = new Set(normalizeForComparison(b).split(' ').filter(Boolean))
  if (!aTokens.size || !bTokens.size) return 0
  let overlap = 0
  for (const token of aTokens) if (bTokens.has(token)) overlap += 1
  return overlap / Math.max(aTokens.size, bTokens.size)
}

export function isMateriallyDifferentQuestion(a: string, b: string) {
  const first = normalizeForComparison(a)
  const second = normalizeForComparison(b)
  if (!first || !second) return false
  if (first === second) return false
  return questionSimilarity(first, second) < 0.72 || Math.abs(first.length - second.length) > 28
}
