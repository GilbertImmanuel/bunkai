import type { Session } from '../types'

/**
 * A recorded model run for the keyless preview. These JSON files are committed
 * to the repo; they never contain a key, a proxy URL or a provider response
 * envelope.
 */
export interface RecordedReceipt {
  provider: string
  model: string
  promptHash: string
  generatedAt: string
  latencyMs: number
  inputTokens: number
  outputTokens: number
  validation: 'passed' | 'repaired' | 'failed'
  repairs: string[]
}

export interface RecordedRun {
  id: string
  title?: string
  session: Session
  receipt: RecordedReceipt
  raw: string
}
