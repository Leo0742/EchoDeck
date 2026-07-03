import { ScanSearch } from 'lucide-react'
import { formatVisualShortcut } from '../visualShortcut'

interface VisualReadyStripProps {
  shortcut: string
  onAskScreen: () => void
}

export function VisualReadyStrip({ shortcut, onAskScreen }: VisualReadyStripProps) {
  return (
    <button className="visual-ready-strip" onClick={onAskScreen}>
      <ScanSearch size={15} />
      <span><strong>Visual Answer ready — press Ask Screen or Cmd+Shift+S to answer from your screen.</strong><small>After capture, you can ask typed or voice follow-ups about the same screenshot.</small></span>
      <kbd>{formatVisualShortcut(shortcut)}</kbd>
    </button>
  )
}
