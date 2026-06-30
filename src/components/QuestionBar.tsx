import { ArrowUp } from 'lucide-react'
import { useState } from 'react'

interface QuestionBarProps {
  onAsk: (question: string) => void
  disabled?: boolean
}

export function QuestionBar({ onAsk, disabled }: QuestionBarProps) {
  const [question, setQuestion] = useState('')
  const submit = () => {
    const value = question.trim()
    if (!value) return
    onAsk(value)
    setQuestion('')
  }

  return (
    <form className="question-bar" onSubmit={(event) => { event.preventDefault(); submit() }}>
      <label htmlFor="manual-question">Ask a question</label>
      <div className="question-control">
        <input
          id="manual-question"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Type a direct question for all three models…"
        />
        <span className="enter-hint">↵ Enter</span>
        <button type="submit" className="ask-button" disabled={disabled || !question.trim()}>
          Ask <ArrowUp size={15} />
        </button>
      </div>
    </form>
  )
}
