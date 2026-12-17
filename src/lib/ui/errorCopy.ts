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

export interface AiRequestErrorMeta {
  detail?: string
  issues?: string[]
  status?: number
}

export class AiRequestError extends Error {
  readonly detail?: string
  readonly issues?: string[]
  readonly status?: number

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
  }
}

export function aiErrorMessage(error: unknown): string {
  if (error instanceof AiRequestError) return error.message
  return 'The breakdown request failed. Try again or use the sample.'
}
