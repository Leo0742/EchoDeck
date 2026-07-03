import type { AnswerLanguageMode, AskRequest } from '../src/types'

export function buildAnswerLanguageInstruction(answerLanguage: AnswerLanguageMode = 'auto') {
  return answerLanguage === 'ru'
    ? 'Answer in Russian unless the latest user question explicitly asks for another language.'
    : answerLanguage === 'en'
      ? 'Answer in clear, simple English unless the latest user question explicitly asks for another language.'
      : 'Use the language of the latest clear question. If it is mixed, follow the language of the explicit request; otherwise prefer Russian when Cyrillic text dominates. For English, use clear B1 English.'
}

export function buildTextSystemInstruction(answerLanguage: AnswerLanguageMode = 'auto') {
  const languageRule = buildAnswerLanguageInstruction(answerLanguage)
  return `You are a fast interview answer assistant.
Answer the latest question using the current topic context if relevant.
If the latest question is a follow-up, resolve references like "this", "it", "этого", "это", and "данный подход" from the topic context.
Give a short answer the user can say aloud.
${languageRule}
Be concise: 2-4 short sentences.

Rules:
- The latest question has priority.
- Use context only when it helps.
- Do not mention that you have context unless needed.
- Do not summarize the whole conversation or repeat the question.
- If there is no clear question, write exactly: No clear question detected.
- Silently repair obvious speech-recognition mistakes in technical terms such as Python, FastAPI, REST API, GraphQL, SQL, JavaScript, endpoints, and authentication.`
}

interface TextUserPromptOptions {
  request: AskRequest
  compactTextContext: string
  contextEnabled: boolean
}

export function buildTextUserPrompt({ request, compactTextContext, contextEnabled }: TextUserPromptOptions) {
  const question = (request.questionText || request.text).trim()
  const recentTranscript = (request.recentContext || '').trim()
  const contextSection = contextEnabled && compactTextContext.trim()
    ? `Current topic context:
"""
${compactTextContext.trim()}
"""

`
    : ''
  return `${contextSection}Latest question:
"""
${question}
"""

Recent transcript:
"""
${recentTranscript}
"""

Answer the latest question.`
}
