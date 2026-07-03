import { describe, expect, it } from 'vitest'
import { AutoAnswerGate } from './autoAnswer'
import { shouldHandleAnswerHotkey } from './hotkeys'
import { detectQuestion, extractLatestQuestionCandidate } from './questionDetector'
import { promotePartial, rollingTranscript, upsertSegment } from './transcript'

describe('rollingTranscript', () => {
  it('keeps only recent final segments and includes the active partial', () => {
    const now = 1_000_000
    const text = rollingTranscript([
      { id: 'old', timestampStart: now - 30_000, text: 'old statement' },
      { id: 'recent', timestampStart: now - 8_000, text: 'What is closure?' }
    ], { timestamp: now, text: 'Could you give an example?' }, 15, now)

    expect(text).toBe('What is closure?\nCould you give an example?')
  })
})

describe('upsertSegment', () => {
  it('replaces a normalized segment without duplicating it', () => {
    const initial = [{ id: '1', timestampStart: 1, text: 'twenty two' }]
    expect(upsertSegment(initial, { id: '1', timestampStart: 1, text: '22' })).toEqual([
      { id: '1', timestampStart: 1, text: '22' }
    ])
  })

  it('replaces a refinement that has a different id but the same audio range', () => {
    const initial = [{ id: 'raw', timestampStart: 1000, timestampEnd: 1800, text: 'rest api' }]
    expect(upsertSegment(initial, {
      id: 'normalized',
      timestampStart: 1000,
      timestampEnd: 1800,
      text: 'REST API'
    })).toEqual([
      { id: 'normalized', timestampStart: 1000, timestampEnd: 1800, text: 'REST API' }
    ])
  })
})

describe('promotePartial', () => {
  it('preserves the active words when transcription stops', () => {
    expect(promotePartial([], { timestamp: 100, text: 'last two seconds' }, 500)).toEqual([
      {
        id: 'stopped-100',
        timestampStart: 100,
        timestampEnd: 500,
        text: 'last two seconds'
      }
    ])
  })
})

describe('QuestionDetector', () => {
  it('detects a Russian interview question', () => {
    const result = detectQuestion({ source: 'final', text: 'Имеете ли вы опыт в Python backend разработке?' })
    expect(result.detected).toBe(true)
    expect(result.language).toBe('ru')
  })

  it('detects an English interview question', () => {
    const result = detectQuestion({ source: 'final', text: 'Can you explain the difference between REST API and GraphQL?' })
    expect(result.detected).toBe(true)
    expect(result.language).toBe('en')
  })

  it('detects mixed noisy STT with Russian phonetic IT words', () => {
    const result = detectQuestion({ source: 'final', text: 'объясните разницу между рест ай пи ай и граф кюэл' })
    expect(result.detected).toBe(true)
    expect(result.questionText).toContain('REST API')
    expect(result.questionText).toContain('GraphQL')
  })

  it('does not trigger on candidate answer phrases', () => {
    expect(detectQuestion({ source: 'final', text: 'да у меня был опыт с FastAPI' }).detected).toBe(false)
    expect(detectQuestion({ source: 'final', text: 'я бы сначала проверил логи и базу данных' }).detected).toBe(false)
  })

  it('does not trigger on a household assistant command in interview mode', () => {
    const result = detectQuestion({ source: 'final', text: 'Can you explain how to turn on the kitchen lights?' })
    expect(result.detected).toBe(false)
  })

  it('detects a partial question before final punctuation arrives', () => {
    const result = detectQuestion({ source: 'partial', text: 'Can you explain the difference between REST API and GraphQL' })
    expect(result.detected).toBe(true)
    expect(result.source).toBe('partial')
  })

  it('extracts the first intro interviewer question without the greeting prefix', () => {
    const result = detectQuestion({
      source: 'final',
      text: 'добрый день леонид давайте начнем с первого знакомства расскажите пожалуйста какой у вас опыт программирования с какими технологиями вы уже работали'
    })
    expect(result.detected).toBe(true)
    expect(result.questionText).toBe('расскажите пожалуйста какой у вас опыт программирования с какими технологиями вы уже работали')
  })

  it('detects a noisy REST/GraphQL question from mixed corrupted STT', () => {
    const result = detectQuestion({
      source: 'partial',
      text: 'отлично тогда следующий вопрос you explain the difference between the rest of your body and the ground fuel in simple course'
    })
    expect(result.detected).toBe(true)
    expect(result.questionText).toContain('you explain the difference')
    expect(result.questionText.length).toBeLessThanOrEqual(300)
  })

  it('extracts a practical backend troubleshooting question', () => {
    const result = detectQuestion({
      source: 'final',
      text: 'хорошо а теперь практически вопрос представьте что вас брать в ботан стал медленно отвечать что вы будете проверять в первую очередь'
    })
    expect(result.detected).toBe(true)
    expect(result.questionText).toContain('представьте')
    expect(result.questionText).toContain('что вы будете проверять')
  })

  it('extracts the commercial experience question', () => {
    const result = detectQuestion({
      source: 'final',
      text: 'последний вопрос почему мы должны взять вас на junior python developer position если у вас еще нет коммерческого опыта'
    })
    expect(result.detected).toBe(true)
    expect(result.questionText).toContain('почему мы должны')
    expect(result.questionText).toContain('коммерческого опыта')
  })

  it('does not trigger on observed candidate answer text', () => {
    const result = detectQuestion({
      source: 'partial',
      text: 'потому что у меня уже есть реальные учебные и личные проекты а я быстро учусь и умею разбираться в чужом коде'
    })
    expect(result.detected).toBe(false)
  })

  it('does not return a giant question candidate from mixed transcript chunks', () => {
    const result = detectQuestion({
      source: 'partial',
      text: 'да у меня был опыт с FastAPI потому что я делал учебные проекты отлично тогда следующий вопрос you explain the difference between the rest of your body and the ground fuel in simple course хорошо а теперь практически вопрос представьте что backend стал медленно отвечать что вы будете проверять в первую очередь'
    })
    expect(result.detected).toBe(true)
    expect(result.questionText.length).toBeLessThanOrEqual(300)
    expect(result.questionText).not.toContain('да у меня был опыт')
  })

  it('returns null from extraction for pure candidate answer text', () => {
    expect(extractLatestQuestionCandidate('потому что у меня уже есть реальные учебные и личные проекты')).toBeNull()
  })
})

describe('AutoAnswerGate', () => {
  it('prevents duplicate partial requests inside cooldown', () => {
    const gate = new AutoAnswerGate({ cooldownMs: 6000 })
    const first = detectQuestion({ source: 'partial', text: 'Can you explain what Python decorators are', now: 1000 })
    expect(gate.plan(first, 1000).action).toBe('send')
    gate.markSent(first, 1000)

    const duplicate = detectQuestion({ source: 'partial', text: 'Can you explain what Python decorators are please', now: 1400 })
    expect(gate.plan(duplicate, 1400).action).toBe('ignore')
  })

  it('restarts when final materially changes a streaming partial question', () => {
    const gate = new AutoAnswerGate({ cooldownMs: 6000 })
    const partial = detectQuestion({ source: 'partial', text: 'Can you explain what Python is', now: 1000 })
    gate.markSent(partial, 1000)

    const final = detectQuestion({ source: 'final', text: 'Can you explain the difference between REST API and GraphQL?', now: 1800 })
    expect(gate.plan(final, 1800, true).action).toBe('restart')
  })

  it('blocks same question during cooldown but allows a different question after cooldown', () => {
    const gate = new AutoAnswerGate({ cooldownMs: 6000 })
    const first = detectQuestion({ source: 'final', text: 'What is FastAPI used for?', now: 1000 })
    gate.markSent(first, 1000)

    const same = detectQuestion({ source: 'final', text: 'What is FastAPI used for?', now: 3000 })
    expect(gate.plan(same, 3000).action).toBe('ignore')

    const next = detectQuestion({ source: 'final', text: 'How would you debug slow SQL queries?', now: 8000 })
    expect(gate.plan(next, 8000).action).toBe('send')
  })

  it('allows a materially different next question even during cooldown', () => {
    const gate = new AutoAnswerGate({ cooldownMs: 6000 })
    const first = detectQuestion({ source: 'partial', text: 'Расскажите пожалуйста какой у вас опыт программирования', now: 1000 })
    gate.markSent(first, 1000)

    const next = detectQuestion({ source: 'partial', text: 'Почему мы должны взять вас на junior python developer position', now: 2200 })
    expect(gate.plan(next, 2200).action).toBe('send')
  })

  it('does not plan a send for candidate answer text after a good question', () => {
    const gate = new AutoAnswerGate({ cooldownMs: 6000 })
    const first = detectQuestion({ source: 'partial', text: 'Почему мы должны взять вас на junior python developer position', now: 1000 })
    gate.markSent(first, 1000)

    const answer = detectQuestion({
      source: 'partial',
      text: 'потому что у меня уже есть реальные учебные и личные проекты',
      now: 1800
    })
    expect(answer.detected).toBe(false)
    expect(gate.plan(answer, 1800).action).toBe('ignore')
  })
})

describe('answer hotkey', () => {
  it('works by physical KeyH even when the keyboard layout changes event.key', () => {
    expect(shouldHandleAnswerHotkey({ code: 'KeyH', key: 'Р' }, 'H')).toBe(true)
  })

  it('ignores repeat and modifier combinations', () => {
    expect(shouldHandleAnswerHotkey({ code: 'KeyH', key: 'h', repeat: true }, 'H')).toBe(false)
    expect(shouldHandleAnswerHotkey({ code: 'KeyH', key: 'h', metaKey: true }, 'H')).toBe(false)
  })

  it('ignores H while typing in an input', () => {
    const target = { matches: (selector: string) => selector.includes('input') } as unknown as EventTarget
    expect(shouldHandleAnswerHotkey({ code: 'KeyH', key: 'h', target }, 'H')).toBe(false)
  })
})
