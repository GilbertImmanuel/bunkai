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
  | 'unknown'

export class AiRequestError extends Error {
  constructor(
    public readonly kind: AiErrorKind,
    message: string,
  ) {
    super(message)
    this.name = 'AiRequestError'
  }
}

export function aiErrorMessage(error: unknown): string {
  if (error instanceof AiRequestError) return error.message
  return 'The breakdown request failed. Try again or use the sample.'
}
