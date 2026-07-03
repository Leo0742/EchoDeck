import type { PartialTranscript, QuestionDetection, QuestionLanguage, QuestionSource, TranscriptSegment } from './types'

const RU_TRIGGERS = [
  'что', 'как', 'почему', 'зачем', 'расскажите', 'объясните', 'имеете ли', 'работали ли',
  'можете ли', 'в чем разница', 'в чём разница', 'чем отличается', 'какой у вас опыт',
  'с какими технологиями', 'что будете проверять', 'почему мы должны', 'представьте что',
  'что вы будете делать', 'как бы вы', 'зачем нужен', 'для чего нужен', 'что такое',
  'чем вы занимались', 'объясни', 'расскажи'
]

const EN_TRIGGERS = [
  'what', 'why', 'how', 'can you', 'could you', 'do you', 'have you', 'explain',
  'tell me', 'describe', 'difference between', 'what is the difference', 'how would you',
  'why should we', 'what would you check', 'do you have experience', 'have you worked with',
  'what is', 'why do'
]

const STRONG_RU_PATTERNS = [
  'расскажите', 'расскажите пожалуйста', 'какой у вас опыт', 'с какими технологиями',
  'имеете ли вы опыт', 'работали ли вы', 'можете ли вы', 'объясните', 'в чем разница',
  'в чём разница', 'чем отличается', 'представьте что', 'представьте', 'что будете проверять',
  'что вы будете делать', 'почему мы должны', 'почему нам стоит', 'последний вопрос',
  'следующий вопрос', 'практический вопрос', 'практически вопрос', 'коммерческого опыта'
]

const STRONG_EN_PATTERNS = [
  'can you explain', 'explain the difference', 'what is the difference', 'do you have experience',
  'have you worked with', 'what would you check', 'how would you', 'why should we',
  'tell me about', 'describe', 'you explain the difference', 'explain the difference between'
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
  'i would first', 'because', 'also', 'yes i have'
]

const STARTER_PATTERNS = [
  'расскажите пожалуйста', 'расскажите', 'объясните', 'имеете ли', 'работали ли',
  'можете ли', 'какой у вас опыт', 'с какими технологиями', 'представьте',
  'почему мы должны', 'почему нам стоит', 'что будете проверять', 'что вы будете делать',
  'последний вопрос', 'следующий вопрос', 'практический вопрос', 'практически вопрос',
  'can you explain', 'you explain the difference', 'explain the difference',
  'what is the difference', 'do you have experience', 'have you worked with',
  'what would you check', 'how would you', 'why should we', 'tell me about', 'describe'
]

const HOUSEHOLD_ASSISTANT_PATTERNS = [
  /\b(?:turn|switch) (?:on|off) .{0,30}\b(?:light|lights|lamp|lamps)\b/u,
  /\b(?:set|start|cancel|stop) .{0,24}\b(?:timer|alarm)\b/u,
  /\b(?:play|pause|stop) .{0,30}\b(?:music|song|podcast)\b/u,
  /\b(?:call|text|message|remind)\b/u,
  /\b(?:включи|выключи) .{0,30}\b(?:свет|лампу|музыку)\b/u,
  /\b(?:поставь|запусти|останови|отмени) .{0,24}\b(?:таймер|будильник)\b/u,
  /\b(?:позвони|напомни|отправь сообщение)\b/u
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
}

export function normalizeObviousSttArtifacts(text: string) {
  return text
    .replace(/(^|\s)рест\s+ай\s+пи\s+ай(?=\s|$)/gi, '$1REST API')
    .replace(/(^|\s)ай\s+пи\s+ай(?=\s|$)/gi, '$1API')
    .replace(/(^|\s)граф\s+кюэ?л[ь]?(?=\s|$)/gi, '$1GraphQL')
    .replace(/(^|\s)фаст\s+(?:апи|эй\s+пи\s+ай)(?=\s|$)/gi, '$1FastAPI')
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
  return ANSWER_LIKE.some((phrase) => normalized.startsWith(phrase))
}

function isHouseholdAssistantCommand(text: string) {
  const normalized = normalizeForComparison(text)
  return HOUSEHOLD_ASSISTANT_PATTERNS.some((pattern) => pattern.test(normalized))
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
  const minChars = input.source === 'manual' ? 3 : input.minChars ?? 20
  const cleaned = normalizeObviousSttArtifacts(input.text)
  const extracted = input.source === 'manual'
    ? {
        text: clampCandidate(cleaned),
        rawSnippet: cleaned,
        confidence: 0.9,
        language: detectLanguage(cleaned),
        reason: 'manual'
      }
    : extractLatestQuestionCandidate(cleaned, input.segments)
  const candidate = extracted?.text ?? ''
  const lower = normalizeForComparison(candidate)
  const ruHits = includesTrigger(lower, RU_TRIGGERS)
  const enHits = includesTrigger(lower, EN_TRIGGERS)
  const strongHits = includesTrigger(lower, STRONG_RU_PATTERNS).length + includesTrigger(lower, STRONG_EN_PATTERNS).length
  const hasQuestionMark = candidate.includes('?')
  const hasTrigger = ruHits.length > 0 || enHits.length > 0
  const answerLike = isCandidateAnswerLike(lower)
  const householdCommand = input.source !== 'manual' && isHouseholdAssistantCommand(cleaned)
  const conciseQuestion = [
    'что такое', 'кто такой', 'кто такая', 'зачем нужен', 'для чего нужен',
    'what is', 'who is', 'define ', 'why use'
  ].some((starter) => lower.includes(starter))
  const enoughLength = lower.length >= minChars || lower.length >= 10 && conciseQuestion
  const detected = Boolean(extracted && !householdCommand && enoughLength && (hasTrigger || hasQuestionMark || strongHits > 0) && !(answerLike && strongHits === 0 && !hasQuestionMark))
  const language = ruHits.length > enHits.length ? 'ru' : enHits.length > ruHits.length ? 'en' : detectLanguage(candidate)
  const confidence = detected
    ? Math.min(0.98, Math.max(extracted?.confidence ?? 0, 0.48 + (hasQuestionMark ? 0.18 : 0) + Math.min(0.3, (ruHits.length + enHits.length + strongHits) * 0.12) + (input.source === 'final' ? 0.05 : 0)))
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
    reason: detected ? extracted?.reason || [...ruHits, ...enHits, hasQuestionMark ? '?' : ''].filter(Boolean).join(', ') : undefined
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
