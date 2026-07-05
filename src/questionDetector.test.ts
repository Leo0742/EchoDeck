import { describe, expect, it } from 'vitest'
import { AutoAnswerGate } from './autoAnswer'
import { detectQuestion } from './questionDetector'

const accepted = [
  'что такое python',
  'расскажи про python',
  'объясни как работает база данных',
  'назови плюсы и минусы python',
  'в чем разница между rest api и graphql',
  'почему база данных медленно отвечает',
  'опиши данную диаграмму',
  'реши это задание',
  'что отвечает каждый элемент',
  'can you explain the difference between REST and GraphQL',
  'compare python and java',
  'what are the pros and cons',
  'расскажи what is database',
  'explain разницу между rest и graphql',
  'что такое API and why it matters',
  'este palacio alberga что такое',
  'расскажи в чем плюсы пайтона в чем минусы',
  'объясни первое задание',
  'можешь решить это задание',
  'почему база данных медленно отвечает',
  'what is REST API',
  'how does a database work'
]

const contextualFollowUps = [
  'почему',
  'подробнее',
  'а плюсы и минусы',
  'назови примеры',
  'что дальше',
  'and why',
  'give examples'
]

const rejectedNoise = [
  'спасибо',
  'окей',
  'да',
  'нет',
  'угу',
  'громче',
  'тише',
  'алиса включи свет',
  'поставь таймер',
  'запекаем в духовке',
  'включи музыку'
]

describe('aggressive interview question detection', () => {
  it.each(accepted)('accepts interview prompt: %s', (text) => {
    const detection = detectQuestion({ source: 'final', text })
    expect(detection.detected, detection.reason).toBe(true)
    expect(detection.confidence).toBeGreaterThanOrEqual(0.75)
  })

  it.each(contextualFollowUps)('accepts contextual follow-up: %s', (text) => {
    const detection = detectQuestion({ source: 'final', text, hasTextContext: true })
    expect(detection.detected, detection.reason).toBe(true)
    expect(detection.reason).toBe('short-follow-up-with-context')
  })

  it.each(contextualFollowUps)('rejects context-dependent follow-up without context: %s', (text) => {
    const detection = detectQuestion({ source: 'final', text })
    expect(detection.detected).toBe(false)
    expect(detection.reason).toBe('rejected-too-short-no-context')
  })

  it.each(rejectedNoise)('rejects household or conversational noise: %s', (text) => {
    const detection = detectQuestion({ source: 'final', text })
    expect(detection.detected).toBe(false)
    expect(detection.reason).toMatch(/^rejected-(?:filler-noise|household-command)$/)
  })

  it('accepts visual deictic follow-ups only with an active visual context', () => {
    expect(detectQuestion({ source: 'final', text: 'объясни это', hasVisualContext: true })).toMatchObject({
      detected: true,
      reason: 'visual-follow-up'
    })
    expect(detectQuestion({ source: 'final', text: 'what is shown here', hasVisualContext: true }).detected).toBe(true)
    expect(detectQuestion({ source: 'final', text: 'объясни это' })).toMatchObject({
      detected: false,
      reason: 'rejected-visual-follow-up-no-context'
    })
  })

  it('accepts a technical conditional follow-up even when punctuation is missing', () => {
    const detection = detectQuestion({ source: 'final', text: 'а если сервер медленно отвечает' })
    expect(detection).toMatchObject({ detected: true, reason: 'technical-topic' })
  })

  it('routes an accepted final prompt through the existing Auto Answer gate', () => {
    const detection = detectQuestion({ source: 'final', text: 'что такое API' })
    expect(new AutoAnswerGate({ cooldownMs: 6000 }).plan(detection, 1000)).toMatchObject({
      action: 'send',
      detection: { reason: 'direct-question' }
    })
  })
})
