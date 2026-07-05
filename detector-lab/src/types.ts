import type { QuestionDetection } from '../../src/types'

export interface DatasetRow {
  id: string
  dialogueId: string
  turnIndex: number
  speaker: string
  text: string
  expectedQuestion: boolean
  kind: string
  topic: string
  requiresContext?: boolean
  hasTextContext?: boolean
  hasVisualContext?: boolean
}

export type Outcome = 'TP' | 'FP' | 'FN' | 'TN'

export interface EvaluatedRow extends DatasetRow {
  detection: Pick<QuestionDetection, 'detected' | 'reason' | 'confidence' | 'questionText' | 'language'>
  outcome: Outcome
}

export interface Counts {
  totalTurns: number
  expectedQuestions: number
  expectedNonQuestions: number
  TP: number
  FP: number
  FN: number
  TN: number
  recall: number
  precision: number
  accuracy: number
  f1: number
  falseNegativeRate: number
  falsePositiveRate: number
}

export interface RankedFailure {
  id: string
  text: string
  reason: string
  topic: string
  kind: string
  confidence: number
}

export interface DetectorReport extends Counts {
  runId: string
  startedAt: string
  finishedAt: string
  datasetPath: string
  byTopic: Record<string, Counts>
  byKind: Record<string, Counts>
  bySpeaker: Record<string, Counts>
  topFailureReasons: Array<{ reason: string; count: number }>
  topFalseNegatives: RankedFailure[]
  topFalsePositives: RankedFailure[]
  suggestedNextTestAdditions: string[]
}

export interface FailureRecord {
  id: string
  dialogueId: string
  turnIndex: number
  speaker: string
  topic: string
  kind: string
  text: string
  expectedQuestion: boolean
  actualDetected: boolean
  reason: string
  confidence: number
  questionText: string
  language: string
  hasTextContext: boolean
  hasVisualContext: boolean
  failureType: 'false_negative' | 'false_positive'
}
