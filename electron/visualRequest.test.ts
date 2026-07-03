import { describe, expect, it } from 'vitest'
import { buildPolzaVisionFollowUpRequestBody, buildPolzaVisionRequestBody, buildVisualFollowUpSystemPrompt, buildVisualRequestDebug, buildVisualSystemPrompt, buildVisualUserPrompt, normalizeVisualContext, VISUAL_FOLLOW_UP_SYSTEM_PROMPT, VISUAL_SYSTEM_PROMPT } from './visualRequest'
import { limitVisualHistory } from './visualSession'

describe('Polza vision request', () => {
  it('builds the documented text plus image_url streaming payload', () => {
    const imageDataUrl = 'data:image/jpeg;base64,TEST_IMAGE_DATA'
    const body = buildPolzaVisionRequestBody({
      model: 'openai/gpt-4o',
      imageDataUrl,
      request: {
        source: 'button',
        detectedQuestion: 'Explain this architecture.',
        recentContext: 'The interviewer is asking about queues.',
        manualQuestion: 'Focus on failure handling.'
      },
      maxTokens: 220,
      temperature: 0.2
    })

    expect(body.model).toBe('openai/gpt-4o')
    expect(body.stream).toBe(true)
    expect(body.max_tokens).toBe(220)
    expect(body.temperature).toBe(0.2)
    expect(body.messages[1].content).toEqual([
      expect.objectContaining({ type: 'text' }),
      { type: 'image_url', image_url: { url: imageDataUrl } }
    ])
  })

  it('includes all context fields while trimming a very long transcript', () => {
    const prompt = buildVisualUserPrompt({
      source: 'global-shortcut',
      detectedQuestion: 'What is the bottleneck?',
      recentContext: `SHOULD_BE_TRIMMED ${'x'.repeat(3000)} KEEP_THE_END`,
      manualQuestion: 'Prefer the database explanation.'
    })

    expect(prompt).toContain('What is the bottleneck?')
    expect(prompt).toContain('Prefer the database explanation.')
    expect(prompt).toContain('KEEP_THE_END')
    expect(prompt).not.toContain('SHOULD_BE_TRIMMED')
    expect(prompt.length).toBeLessThan(3000)
  })

  it('prioritizes quiz solving and the optional manual visual question', () => {
    expect(VISUAL_SYSTEM_PROMPT).toContain('multiple-choice question or quiz')
    expect(VISUAL_SYSTEM_PROMPT).toContain('identify the correct option(s)')
    expect(VISUAL_SYSTEM_PROMPT).toContain('already marked correct answers')

    const prompt = buildVisualUserPrompt({
      source: 'button',
      detectedQuestion: 'Describe everything on screen.',
      recentContext: 'Noisy transcript context.',
      manualQuestion: 'Which option is correct?'
    })
    expect(prompt.indexOf('Which option is correct?')).toBeLessThan(prompt.indexOf('Describe everything on screen.'))
    expect(prompt).toContain('highest priority')
  })

  it('uses the same answer language mode for initial and follow-up visual prompts', () => {
    expect(buildVisualSystemPrompt('ru')).toContain('Answer in Russian unless')
    expect(buildVisualFollowUpSystemPrompt('en')).toContain('Answer in clear, simple English unless')
    const body = buildPolzaVisionRequestBody({
      model: 'openai/gpt-4o', imageDataUrl: 'data:image/png;base64,TEST', request: { source: 'button' },
      maxTokens: 120, temperature: 0.2, answerLanguageMode: 'ru'
    })
    expect(body.messages[0].content).toContain('Answer in Russian unless')
  })

  it('builds a safe debug summary without retaining image base64', () => {
    const imageBase64 = 'FULL_PRIVATE_IMAGE_BASE64_SHOULD_NOT_APPEAR'
    const request = {
      source: 'global-shortcut' as const,
      detectedQuestion: 'Which answer is correct?',
      recentContext: 'The interviewer asked about typography.',
      manualQuestion: 'Return only the marked correct options.'
    }
    const context = normalizeVisualContext(request, 1000)
    const requestBody = buildPolzaVisionRequestBody({
      model: 'openai/gpt-4o',
      imageDataUrl: `data:image/jpeg;base64,${imageBase64}`,
      request,
      maxTokens: 220,
      temperature: 0.2
    })
    const debug = buildVisualRequestDebug({
      requestBody,
      modelLabel: 'Polza GPT-4o Vision',
      timestamp: '2026-07-02T09:00:00.000Z',
      source: request.source,
      previewPresent: true,
      context
    })

    expect(debug).toMatchObject({
      imageAttached: true,
      imageMime: 'image/jpeg',
      imageDataUrlPrefix: 'data:image/jpeg;base64',
      previewPresent: true,
      detectedQuestion: request.detectedQuestion,
      recentContext: request.recentContext,
      manualQuestion: request.manualQuestion
    })
    expect(debug.imageDataUrlLength).toBeGreaterThan(debug.imageDataUrlPrefix.length)
    expect(JSON.stringify(debug)).not.toContain(imageBase64)
  })

  it('resends the same screenshot with the latest question and limited history for follow-up', () => {
    const imageDataUrl = 'data:image/jpeg;base64,SAME_PRIVATE_SCREENSHOT'
    const allHistory = Array.from({ length: 8 }, (_, index) => ({
      id: `turn-${index}`,
      role: index % 2 === 0 ? 'user' as const : 'assistant' as const,
      text: `History turn ${index}`,
      timestamp: '2026-07-02T10:00:00.000Z'
    }))
    const history = limitVisualHistory(allHistory, 6, 2500)
    const body = buildPolzaVisionFollowUpRequestBody({
      model: 'openai/gpt-4o',
      imageDataUrl,
      initialDetectedQuestion: 'Explain this diagram.',
      initialRecentContext: 'The interviewer asked about queues.',
      initialManualQuestion: '',
      history,
      followUpQuestion: 'Explain the second part more simply.',
      maxContextChars: 2500,
      maxTokens: 220,
      temperature: 0.2
    })
    const content = body.messages[1].content
    if (!Array.isArray(content)) throw new Error('Expected multimodal follow-up content')
    const textItem = content.find((item) => item.type === 'text')
    if (!textItem || !('text' in textItem) || !textItem.text) throw new Error('Expected follow-up text prompt')
    expect(VISUAL_FOLLOW_UP_SYSTEM_PROMPT).toContain('same screenshot')
    expect(content).toContainEqual({ type: 'image_url', image_url: { url: imageDataUrl } })
    expect(textItem.text).toContain('Explain the second part more simply.')
    expect(textItem.text).toContain('History turn 7')
    expect(textItem.text).not.toContain('History turn 0')

    const debug = buildVisualRequestDebug({
      requestBody: body,
      modelLabel: 'Polza GPT-4o Vision',
      timestamp: '2026-07-02T10:01:00.000Z',
      source: 'follow-up',
      previewPresent: true,
      context: { detectedQuestion: 'Explain this diagram.', recentContext: 'Queues.', manualQuestion: '', capturedAt: 1000 },
      session: { id: 'session-1', followUpEnabled: true, turnCount: 10, usingPreviousScreenshot: true, historyTurnsSent: history.length, latestFollowUpQuestion: 'Explain the second part more simply.' }
    })
    expect(debug).toMatchObject({ usingPreviousScreenshot: true, historyTurnsSent: 6, latestFollowUpQuestion: 'Explain the second part more simply.' })
    expect(JSON.stringify(debug)).not.toContain('SAME_PRIVATE_SCREENSHOT')
  })

  it('marks a voice follow-up clearly and resends the same image_url', () => {
    const imageDataUrl = 'data:image/jpeg;base64,VOICE_PRIVATE_SCREENSHOT'
    const body = buildPolzaVisionFollowUpRequestBody({
      model: 'openai/gpt-4o',
      imageDataUrl,
      initialDetectedQuestion: 'Explain the slide.',
      initialRecentContext: 'Recent interview context.',
      initialManualQuestion: '',
      history: [],
      followUpQuestion: 'What does the second arrow mean?',
      followUpSource: 'voice',
      maxContextChars: 2500,
      maxTokens: 220,
      temperature: 0.2
    })
    const content = body.messages[1].content
    if (!Array.isArray(content)) throw new Error('Expected multimodal voice follow-up content')
    expect(content).toContainEqual({ type: 'image_url', image_url: { url: imageDataUrl } })
    expect(content.find((item) => item.type === 'text')).toMatchObject({
      text: expect.stringContaining('Latest voice follow-up question')
    })
    expect(JSON.stringify(buildVisualRequestDebug({
      requestBody: body,
      modelLabel: 'Polza GPT-4o Vision',
      timestamp: '2026-07-02T10:02:00.000Z',
      source: 'follow-up',
      previewPresent: true,
      context: { detectedQuestion: 'Explain the slide.', recentContext: '', manualQuestion: '', capturedAt: 1000 }
    }))).not.toContain('VOICE_PRIVATE_SCREENSHOT')
  })
})
