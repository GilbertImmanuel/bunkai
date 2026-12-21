/**
 * UI-safe AI error copy. This module must not import transport, providers or
 * settings, so the preview can render an error state without the AI module.
 */
export type AiErrorKind =
  | 'missing-key'
  | 'missing-proxy'
  | 'invalid-proxy'
  | 'invalid-key'
  | 'rate-limit'
  | 'model'
  | 'network'
  | 'provider'
  | 'format'
  | 'content'
  | 'timeout'
  | 'blocked'
  | 'unknown'

interface AiRequestErrorMeta {
  detail?: string
  issues?: string[]
  status?: number
  attempts?: number
  attemptMs?: number[]
  responseBytes?: number
  truncated?: boolean
  requestId?: string
}

export class AiRequestError extends Error {
  readonly detail?: string
  readonly issues?: string[]
  readonly status?: number
  readonly attempts?: number
  readonly attemptMs?: number[]
  readonly responseBytes?: number
  readonly truncated?: boolean
  readonly requestId?: string

  constructor(
    public readonly kind: AiErrorKind,
    message: string,
    meta: AiRequestErrorMeta = {},
  ) {
    super(message)
    this.name = 'AiRequestError'
    this.detail = meta.detail
    this.issues = meta.issues
    this.status = meta.status
    this.attempts = meta.attempts
    this.attemptMs = meta.attemptMs ? [...meta.attemptMs] : undefined
    this.responseBytes = meta.responseBytes
    this.truncated = meta.truncated
    this.requestId = meta.requestId
  }
}

export function aiErrorMessage(error: unknown): string {
  if (error instanceof AiRequestError) return error.message
  return 'The breakdown request failed. Try again or use the sample.'
}
