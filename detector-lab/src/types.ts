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
  datasetTotalTurns: number
  skippedDatasetMarkers: number
  evaluatedTurns: number
  byTopic: Record<string, Counts>
  byKind: Record<string, Counts>
  bySpeaker: Record<string, Counts>
  topFailureReasons: Array<{ reason: string; count: number }>
  topFalseNegatives: RankedFailure[]
  topFalsePositives: RankedFailure[]
  suggestedNextTestAdditions: string[]
}

export interface FailureGroup {
  normalizedText: string
  text: string
  count: number
  sourceFailureIds: string[]
  reasons: Record<string, number>
  topics: Record<string, number>
  kinds: Record<string, number>
  failureType: 'false_negative' | 'false_positive'
}

export interface RegressionCandidate {
  sourceFailureIds: string[]
  text: string
  expectedQuestion: boolean
  hasTextContext: boolean
  hasVisualContext: boolean
  kind: string
  topic: string
  failureType: 'false_negative' | 'false_positive'
  reason: string
  suggestedTestName: string
}

export interface CodexHandoff {
  runId: string
  datasetPath: string
  datasetTotalTurns: number
  skippedDatasetMarkers: number
  evaluatedTurns: number
  metrics: Pick<Counts, 'recall' | 'precision' | 'accuracy' | 'f1' | 'falseNegativeRate' | 'falsePositiveRate'>
  counts: Pick<Counts, 'expectedQuestions' | 'expectedNonQuestions' | 'TP' | 'FP' | 'FN' | 'TN'>
  topFalseNegativesGrouped: FailureGroup[]
  topFalsePositivesGrouped: FailureGroup[]
  failuresByReason: Record<string, number>
  failuresByKind: Record<string, number>
  failuresByTopic: Record<string, number>
  detectorReasons: Record<string, number>
  datasetIssues: string[]
  detectorIssues: string[]
  skippedArtificialMarkers: Array<{ kind: string; count: number; exampleText: string }>
  suggestedRegressionCases: RegressionCandidate[]
  suggestedNextTasks: string[]
  remainingWorkSummary: string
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
