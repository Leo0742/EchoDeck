import type { QuestionDetection } from './types'
import { fingerprintQuestion, isMateriallyDifferentQuestion, questionSimilarity } from './questionDetector'

export interface AutoAnswerGateConfig {
  cooldownMs: number
}

export type AutoAnswerDecision =
  | { action: 'send'; detection: QuestionDetection }
  | { action: 'restart'; detection: QuestionDetection }
  | { action: 'ignore'; reason: string }

export class AutoAnswerGate {
  private lastFingerprint = ''
  private lastDetection: QuestionDetection | null = null
  private sentAtByFingerprint = new Map<string, number>()

  constructor(private readonly config: AutoAnswerGateConfig) {}

  plan(detection: QuestionDetection, now = Date.now(), answerStreaming = false): AutoAnswerDecision {
    if (!detection.detected) return { action: 'ignore', reason: 'not-detected' }

    const fingerprint = fingerprintQuestion(detection.questionText)
    const sameAsLast = this.lastFingerprint && questionSimilarity(this.lastFingerprint, fingerprint) > 0.86
    const lastExactSentAt = this.sentAtByFingerprint.get(fingerprint) ?? 0
    const exactInCooldown = lastExactSentAt > 0 && now - lastExactSentAt < this.config.cooldownMs
    const nearDuplicateFingerprint = [...this.sentAtByFingerprint.keys()].find((sentFingerprint) => questionSimilarity(sentFingerprint, fingerprint) > 0.82)
    const nearDuplicateInCooldown = nearDuplicateFingerprint
      ? now - (this.sentAtByFingerprint.get(nearDuplicateFingerprint) ?? 0) < this.config.cooldownMs
      : false

    if (this.lastDetection && detection.source === 'final' && this.lastDetection.source === 'partial') {
      if (answerStreaming && isMateriallyDifferentQuestion(this.lastDetection.questionText, detection.questionText)) {
        return { action: 'restart', detection }
      }
      if (sameAsLast) return { action: 'ignore', reason: 'final-same-as-partial' }
    }

    if (exactInCooldown || nearDuplicateInCooldown) return { action: 'ignore', reason: 'same-question-cooldown' }

    return { action: 'send', detection }
  }

  markSent(detection: QuestionDetection, now = Date.now()) {
    this.lastFingerprint = fingerprintQuestion(detection.questionText)
    this.sentAtByFingerprint.set(this.lastFingerprint, now)
    this.lastDetection = detection
  }

  reset() {
    this.lastFingerprint = ''
    this.lastDetection = null
    this.sentAtByFingerprint.clear()
  }
}
