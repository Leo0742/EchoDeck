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

const tunedContextualFollowUps = [
  'Подробней.',
  'Что по памяти?',
  'А по безопасности?',
  'А если пользователей миллион?',
  'А в проде что бы ты проверил?',
  'What would you check in production?',
  'What about performance?'
]

const tunedImperativeAndTroubleshootingPrompts = [
  'Give an example of using containers.',
  'Give me an example of Docker Compose.',
  'Show an example of a cache strategy.',
  'Provide an example of API versioning.',
  'Представь, что в проекте проблема с деплой. Что ты будешь проверять?',
  'Представь, что в проекте проблема с инкапсуляцию. Что ты будешь проверять?',
  'Представь, что в проекте проблема с обучение. Что ты будешь проверять?',
  'Для чего нужен шардинг базы?',
  'Describe pros and cons of message queues.',
  'How does message queues work?',
  'Can you explain what message queues is?',
  'Compare message queues and HTTP.'
]

const candidateAnswers = [
  'I would not make the architecture more complex without a clear reason.',
  'In my project, I used a similar approach for the backend part.',
  'I would first check logs, configuration, and recent changes.',
  'The main idea is to separate responsibilities between components.',
  'It is also important to add tests so old logic is not broken.',
  'Я бы не стал сразу усложнять архитектуру без понятной причины.',
  'Я бы сначала проверил логи, конфигурацию и последние изменения.',
  'В моём проекте я использовал похожий подход для backend части.',
  'Основная идея в том, чтобы разделить ответственность между компонентами.',
  'Также важно написать тесты, чтобы не сломать старую логику.',
  'Это стиль API для взаимодействия через HTTP.'
]

const pythonValidationPrompts = [
  'Что такое GIL в Python?',
  'что такое джил в питоне',
  'объясни референс каунтинг',
  'что такое мьютабл дефолт аргумент',
  'расскажи про фаст апи',
  'что делает пайдентик',
  'чем нампай быстрее обычного пайтона',
  'объясни пайторч тензоры',
  'что такое пайтест фикстура',
  'как работает асинкио и ивент луп',
  'Give example использования pytest.',
  'Give a short example of pandas.'
]

const pythonContextualPrompts = [
  'А пример кода?',
  'А как это связано с GIL?',
  'А если это FastAPI проект?',
  'А что с памятью?',
  'Can you show code?',
  'How would you debug it?'
]

const pythonCandidateAnswers = [
  'В моём проекте FastAPI я использовал похожий подход.',
  'Я бы сначала написал тест, который воспроизводит ошибку.',
  'Основная идея в том, что Python управляет памятью автоматически.',
  'Также важно понимать разницу между CPU-bound и IO-bound задачами.',
  'In my FastAPI project, I used a similar approach.',
  'I would first write a test that reproduces the bug.',
  'The main idea is that Python manages memory automatically.',
  'It is also important to separate CPU-bound and IO-bound work.'
]

const heldoutGeneralPrompts = [
  'Давай обсудим API gateway. Как ты это объяснишь?',
  'У тебя на проекте появляется idempotency. Что ты делаешь первым делом?',
  'Представь, что rollback внезапно ломается в проде. Какой план диагностики?',
  'В каких случаях cache stampede может быть плохим решением?',
  'How would you monitor rate limiter in production?',
  'Can you walk me through query plan step by step?',
  'В каких случаях union find может быть плохим решением?'
]

const heldoutGeneralContextualPrompts = [
  'А если пользователь жалуется, но логов нет?',
  'И как это проверить тестами?',
  'Что бы ты сказал тимлиду?',
  'А какие метрики смотреть?',
  'What is the smallest example?',
  'Which metrics matter here?'
]

const heldoutGeneralCandidateAnswers = [
  'В моём проекте похожая проблема решалась через более явное разделение ответственности.',
  'Я не уверен на сто процентов, но начал бы с простого воспроизведения бага.',
  'Основная идея здесь в том, чтобы уменьшить связанность компонентов.',
  'Я бы не стал сразу добавлять сложную инфраструктуру без измерений.',
  'In my project, a similar issue was solved by separating responsibilities.',
  'I am not fully sure, but I would start with a minimal reproduction.',
  'The main idea here is to reduce coupling between components.',
  'I would not add complex infrastructure without measurements.',
  'У меня был учебный пример, где это помогло упростить backend код.',
  'I think we should compare solution complexity with real value.',
  'I had a student project where this made the backend code easier to maintain.'
]

const adversarialMessyPrompts = [
  'окей а вот с FastAPI как быть',
  'слушай а если GIL падает только ночью',
  'ну допустим у тебя PostgreSQL и оно начинает тупить',
  'вот ты сказал index, а минус какой',
  'так а mutable default почему опасен',
  'и как бы ты это дебажил если там asyncio',
  'а если в проде Redis отваливается',
  'по SQLAlchemy что бы ты проверял первым',
  'давай без теории, как ты проверишь Docker',
  'смотри, пользователь говорит что FastAPI не работает, твои действия',
  'а если логов нет, но есть подозрение на deadlock',
  'какой самый простой пример с pytest fixture',
  'как объяснить GIL джуну',
  'а если GIL starts failing in prod, что смотреть',
  'what would you check если проблема в event loop',
  'что делать if Docker breaks only under load',
  'give short пример для Pydantic',
  'а если PyTorch memory жрёт, что дальше',
  'окей а вот с team conflict как быть',
  'ну а почему это не решается просто через deadline'
]

const adversarialContextualPrompts = [
  'а дальше',
  'и что потом',
  'а почему именно так',
  'а если без логов',
  'а если это не воспроизводится',
  'а в проде',
  'а под нагрузкой',
  'а как проверить',
  'а тестами как',
  'а мониторинг какой',
  'а метрики какие',
  'а где узкое место',
  'а что с памятью',
  'а что с безопасностью',
  'what about monitoring',
  'which metrics',
  'what is the bottleneck',
  'what if rollback is impossible',
  'and then',
  'then а что с памятью',
  'ну which metrics',
  'окей what about memory'
]

const adversarialCandidateAnswers = [
  'я бы это дебажил через логи и метрики',
  'я сказал бы что проблема скорее всего в индексе',
  'я не уверен почему это происходит, но начал бы с воспроизведения',
  'в моём проекте база тупила из-за запроса',
  'я объяснял это через пример с очередью',
  'мне кажется тут сначала нужно понять контекст',
  'я бы не стал добавлять очередь без измерений',
  'я использовал FastAPI и pytest в учебном проекте',
  'у меня был похожий случай с Docker',
  'основная идея в том чтобы разделить ответственность',
  'также важно не сломать старую логику',
  'сначала я бы проверил конфигурацию и последние изменения',
  'не могу точно сказать без логов',
  'я думаю проблема может быть в соединениях с базой',
  'I would debug it through logs and metrics',
  'I would say the problem is probably in the index',
  'I am not sure why it happens, but I would start with reproduction',
  'in my project the database was slow because of one query',
  'I explained it using a queue example',
  'I think we first need to understand the context',
  'I would not add a queue without measurements',
  'I used FastAPI and pytest in a student project',
  'I had a similar case with Docker',
  'the main idea is to separate responsibilities',
  'it is also important not to break old logic',
  'first I would check configuration and recent changes',
  'I cannot say exactly without logs',
  'I think the issue may be in database connections',
  'I need to explain it to the team later',
  'я уже рассказал что такое REST',
  'I am going to explain how a generator works',
  'I already explained what REST is',
  'the task said we should check indexes'
]

const adversarialNoise = ['can you hear me']

const ambiguousTechnicalFragments = [
  'REST', 'индексы', 'GIL', 'FastAPI', 'очередь', 'логирование', 'cache',
  'Docker', 'pytest', 'asyncio', 'ну база', 'а память', 'security', 'performance'
]

const adversarialAdditionalContextualPrompts = [
  'окей а как это объяснить проще',
  'а вот what if there are millions of rows',
  'окей why exactly',
  'then а что сказал бы тимлиду',
  'окей what about tests',
  'then what if there are no logs'
]

const adversarialAdditionalMainPrompts = [
  'okay, what would you do if TLS fails only at night',
  'если connection pool замедляет систему, что смотреть',
  'if blocking IO hurts performance, what do you inspect',
  "let's say background tasks starts getting slow in production",
  'right а если в проде Redis отваливается',
  'so give short пример для Pydantic',
  'слушай что делать if Docker breaks only under load',
  'так какой самый простой пример с pytest fixture',
  'ну где тут может быть bottleneck',
  'right what happens if rollback fails'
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

  it.each(tunedContextualFollowUps)('accepts tuned contextual follow-up: %s', (text) => {
    expect(detectQuestion({ source: 'final', text, hasTextContext: true })).toMatchObject({
      detected: true,
      reason: 'short-follow-up-with-context'
    })
  })

  it.each(['Подробней.', 'Что по памяти?', 'А по безопасности?'])('rejects tuned follow-up without context: %s', (text) => {
    expect(detectQuestion({ source: 'final', text })).toMatchObject({
      detected: false,
      reason: 'rejected-too-short-no-context'
    })
  })

  it('accepts the remaining short security follow-up with context', () => {
    expect(detectQuestion({ source: 'final', text: 'А безопасность?', hasTextContext: true }).detected).toBe(true)
  })

  it.each(tunedImperativeAndTroubleshootingPrompts)('accepts lab regression prompt: %s', (text) => {
    expect(detectQuestion({ source: 'final', text }).detected).toBe(true)
  })

  it.each(candidateAnswers)('rejects candidate-answer regression: %s', (text) => {
    expect(detectQuestion({ source: 'final', text }).detected).toBe(false)
  })

  it.each(pythonValidationPrompts)('accepts Python validation prompt: %s', (text) => {
    expect(detectQuestion({ source: 'final', text }).detected).toBe(true)
  })

  it.each(pythonContextualPrompts)('accepts Python contextual validation prompt: %s', (text) => {
    expect(detectQuestion({ source: 'final', text, hasTextContext: true }).detected).toBe(true)
  })

  it.each(pythonCandidateAnswers)('rejects Python candidate answer: %s', (text) => {
    expect(detectQuestion({ source: 'final', text }).detected).toBe(false)
  })

  it.each(heldoutGeneralPrompts)('accepts held-out general prompt: %s', (text) => {
    expect(detectQuestion({ source: 'final', text }).detected).toBe(true)
  })

  it.each(heldoutGeneralContextualPrompts)('accepts held-out contextual prompt: %s', (text) => {
    expect(detectQuestion({ source: 'final', text, hasTextContext: true }).detected).toBe(true)
  })

  it.each(heldoutGeneralCandidateAnswers)('rejects held-out candidate answer: %s', (text) => {
    expect(detectQuestion({ source: 'final', text }).detected).toBe(false)
  })

  it.each(adversarialMessyPrompts)('accepts adversarial messy prompt: %s', (text) => {
    expect(detectQuestion({ source: 'final', text }).detected).toBe(true)
  })

  it('accepts an adversarial visual follow-up only with visual context', () => {
    expect(detectQuestion({ source: 'final', text: 'а это красное что значит', hasVisualContext: true }).detected).toBe(true)
    expect(detectQuestion({ source: 'final', text: 'а это красное что значит' }).detected).toBe(false)
  })

  it.each(adversarialContextualPrompts)('accepts adversarial contextual prompt: %s', (text) => {
    expect(detectQuestion({ source: 'final', text, hasTextContext: true }).detected).toBe(true)
  })

  it.each(adversarialContextualPrompts)('rejects adversarial contextual prompt without context: %s', (text) => {
    expect(detectQuestion({ source: 'final', text }).detected).toBe(false)
  })

  it.each(adversarialCandidateAnswers)('rejects adversarial candidate answer: %s', (text) => {
    expect(detectQuestion({ source: 'final', text }).detected).toBe(false)
  })

  it.each(adversarialNoise)('rejects adversarial conversational noise: %s', (text) => {
    expect(detectQuestion({ source: 'final', text }).detected).toBe(false)
  })

  it.each(ambiguousTechnicalFragments)('rejects ambiguous technical fragment without context: %s', (text) => {
    expect(detectQuestion({ source: 'final', text }).detected).toBe(false)
  })

  it('rejects an artificial visual-context dataset marker in the live detector', () => {
    expect(detectQuestion({ source: 'final', text: '[visual context active: screenshot/slide/task]' })).toMatchObject({
      detected: false,
      reason: 'rejected-dataset-marker'
    })
  })

  it.each(adversarialAdditionalContextualPrompts)('accepts additional adversarial contextual prompt: %s', (text) => {
    expect(detectQuestion({ source: 'final', text, hasTextContext: true }).detected).toBe(true)
  })

  it.each(adversarialAdditionalContextualPrompts)('rejects additional adversarial contextual prompt without context: %s', (text) => {
    expect(detectQuestion({ source: 'final', text }).detected).toBe(false)
  })

  it.each(adversarialAdditionalMainPrompts)('accepts additional adversarial main prompt: %s', (text) => {
    expect(detectQuestion({ source: 'final', text }).detected).toBe(true)
  })

  it.each(rejectedNoise)('rejects household or conversational noise: %s', (text) => {
    const detection = detectQuestion({ source: 'final', text })
    expect(detection.detected).toBe(false)
    expect(detection.reason).toMatch(/^rejected-(?:filler-noise|household-command)$/)
  })

  it.each([
    'Сегодня мы обсуждаем GIL в Python.',
    'The team uses Docker health checks in production.',
    'This slide mentions a Kubernetes readiness probe.',
    'JWT и OAuth часто встречается в backend-проектах.'
  ])('rejects technical statements from the research dataset: %s', (text) => {
    expect(detectQuestion({ source: 'final', text })).toMatchObject({
      detected: false,
      reason: 'rejected-statement-like'
    })
  })

  it('rejects an English candidate opinion about a technical topic', () => {
    expect(detectQuestion({ source: 'final', text: 'I think a Kubernetes readiness probe is useful here.' })).toMatchObject({
      detected: false,
      reason: 'rejected-answer-like'
    })
  })

  it('accepts a hypothetical troubleshooting question without relying on punctuation', () => {
    expect(detectQuestion({ source: 'final', text: 'Допустим сломался asyncio event loop что проверишь первым' })).toMatchObject({
      detected: true,
      reason: 'hypothetical-interview-frame'
    })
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
