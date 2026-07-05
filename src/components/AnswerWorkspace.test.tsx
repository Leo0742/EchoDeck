import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { buildAnswerModels } from '../answerModels'
import { AnswerWorkspace, type AnswerViewStates } from './AnswerWorkspace'

const models = buildAnswerModels({})
const answers: AnswerViewStates = Object.fromEntries(models.map((model, index) => [model.id, {
  status: index === 5 ? 'error' : 'done',
  text: index === 5 ? '' : `Answer from ${model.label}`,
  error: index === 5 ? 'Timed out' : undefined,
  firstTokenMs: 300 + index * 100,
  completeMs: 700 + index * 200,
  failureKind: index === 5 ? 'timeout' : undefined
}]))

describe('AnswerWorkspace', () => {
  it('renders only the three enabled models in Normal mode', () => {
    const html = renderToStaticMarkup(
      <AnswerWorkspace models={models} answers={answers} benchmarkMode={false} onCopy={() => undefined} />
    )

    expect(html).toContain('YandexGPT 5.1 Pro')
    expect(html).toContain('YandexGPT Lite')
    expect(html).toContain('Polza Qwen3 Max')
    expect(html).not.toContain('Polza GPT-5.4 Mini')
    expect(html).not.toContain('Benchmark comparison')
  })

  it('renders all benchmark models in the compact comparison table', () => {
    const html = renderToStaticMarkup(
      <AnswerWorkspace models={models} answers={answers} benchmarkMode onCopy={() => undefined} />
    )

    expect(html).toContain('Benchmark comparison')
    expect(html).toContain('<table')
    for (const model of models) expect(html).toContain(model.label)
    expect(html).toContain('First token')
    expect(html).toContain('Full answer')
    expect(html).toContain('Timeout')
  })

  it('renders fenced code and keeps the streaming caret', () => {
    const streamingAnswers = {
      ...answers,
      'yandex-pro': { status: 'streaming' as const, text: '```python\nprint("hello")\n```' }
    }
    const html = renderToStaticMarkup(
      <AnswerWorkspace models={models} answers={streamingAnswers} benchmarkMode={false} onCopy={() => undefined} />
    )
    expect(html).toContain('<pre><code>print(&quot;hello&quot;)</code></pre>')
    expect(html).not.toContain('```python')
    expect(html).toContain('stream-caret')
  })
})
