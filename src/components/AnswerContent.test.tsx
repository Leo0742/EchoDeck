import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AnswerContent } from './AnswerContent'

describe('AnswerContent', () => {
  it('renders plain answer text', () => {
    expect(renderToStaticMarkup(<AnswerContent text="A short practical answer." />)).toContain('<p>A short practical answer.</p>')
  })

  it('renders multiple paragraphs and inline code', () => {
    const html = renderToStaticMarkup(<AnswerContent text={'First paragraph.\n\nUse `pytest -q` next.'} />)
    expect(html.match(/<p>/g)).toHaveLength(2)
    expect(html).toContain('<code class="answer-inline-code">pytest -q</code>')
  })

  it('renders a fenced Python block without literal fence markdown', () => {
    const html = renderToStaticMarkup(<AnswerContent text={'Example:\n\n```python\ndef greet(name):\n    return f"Hi {name}"\n```'} />)
    expect(html).toContain('<figcaption>python</figcaption>')
    expect(html).toContain('<pre><code>def greet(name):\n    return f&quot;Hi {name}&quot;</code></pre>')
    expect(html).not.toContain('```python')
  })

  it('escapes HTML and scripts as untrusted text', () => {
    const html = renderToStaticMarkup(<AnswerContent text={'<script>globalThis.hacked = true</script>\n\n<img src=x onerror=alert(1)>'} />)
    expect(html).toContain('&lt;script&gt;')
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;')
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('<img')
  })
})
