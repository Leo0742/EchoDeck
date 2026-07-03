import { Eye, MessageSquareText, Radio } from 'lucide-react'

interface LiveReadyStateProps {
  windowSeconds: number
  onStart: () => void
  onAskRecent: () => void
  onAskScreen: () => void
}

export function LiveReadyState({ windowSeconds, onStart, onAskRecent, onAskScreen }: LiveReadyStateProps) {
  return (
    <section className="live-ready-state">
      <div><Radio size={22} /><h1>Ready for the interview</h1><p>Choose one action. Auto Answer will handle clear spoken questions after Start.</p></div>
      <div className="ready-actions">
        <button onClick={onStart}><MessageSquareText size={16} /><strong>Start listening</strong><span>Live transcript and auto answers.</span></button>
        <button onClick={onAskRecent}><Radio size={16} /><strong>Ask last {windowSeconds}s</strong><span>Send recent speech manually.</span></button>
        <button onClick={onAskScreen}><Eye size={16} /><strong>Ask Screen</strong><span>Answer from visible slide, code, or quiz.</span></button>
      </div>
    </section>
  )
}
