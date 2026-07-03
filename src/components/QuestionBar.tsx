import { ArrowUp } from 'lucide-react'

interface QuestionBarProps {
  value: string
  onChange: (value: string) => void
  onAsk: (question: string) => void
  disabled?: boolean
}

export function QuestionBar({ value: question, onChange, onAsk, disabled }: QuestionBarProps) {
  const submit = () => {
    const value = question.trim()
    if (!value) return
    onAsk(value)
    onChange('')
  }

  return (
    <form className="question-bar" onSubmit={(event) => { event.preventDefault(); submit() }}>
      <label htmlFor="manual-question">Ask a question</label>
      <div className="question-control">
        <input
          id="manual-question"
          value={question}
          onChange={(event) => onChange(event.target.value)}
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
