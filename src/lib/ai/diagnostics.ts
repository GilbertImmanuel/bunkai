import { AiRequestError, type AiErrorKind } from '../ui/errorCopy'

export interface DiagnosticRecord {
  buildId: string
  at: string
  provider: string
  model: string
  kind: AiErrorKind
  detail?: string
  requestId?: string
  status?: number
  attempts: number
  attemptMs: number[]
  responseBytes?: number
  truncated?: boolean
  userAgent: string
}

export interface DiagnosticInput {
  error: unknown
  provider: string
  model: string
  attempts?: number
  attemptMs?: number[]
  responseBytes?: number
  truncated?: boolean
  buildId?: string
  now?: Date
  userAgent?: string
}

export const DIAGNOSTIC_RECORD_LIMIT = 3

const SAFE_TOKEN = /^[a-z0-9-]{1,40}$/i
const BUILD_ID = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'local'

function safeToken(value: unknown): string | undefined {
  return typeof value === 'string' && SAFE_TOKEN.test(value) ? value : undefined
}

function cleanCount(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : undefined
}

function cleanDuration(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.round(value)
    : undefined
}

function cleanAttemptMs(values: unknown): number[] {
  if (!Array.isArray(values)) return []
  return values.map(cleanDuration).filter((value): value is number => value !== undefined)
}

export function appendDiagnosticRecord(
  records: DiagnosticRecord[],
  record: DiagnosticRecord,
): DiagnosticRecord[] {
  return [record, ...records].slice(0, DIAGNOSTIC_RECORD_LIMIT)
}

export function buildDiagnosticRecord(input: DiagnosticInput): DiagnosticRecord {
  const aiError = input.error instanceof AiRequestError ? input.error : undefined
  const kind: AiErrorKind = aiError?.kind ?? 'unknown'
  const detail = safeToken(aiError?.detail) ?? safeToken(kind) ?? 'unknown'
  const attemptMs = cleanAttemptMs(input.attemptMs ?? aiError?.attemptMs)
  const attempts = cleanCount(input.attempts) ?? cleanCount(aiError?.attempts) ?? attemptMs.length
  const status = cleanCount(aiError?.status)
  const responseBytes = cleanCount(input.responseBytes ?? aiError?.responseBytes)
  const truncated =
    typeof input.truncated === 'boolean'
      ? input.truncated
      : typeof aiError?.truncated === 'boolean'
        ? aiError.truncated
        : undefined
  const userAgent =
    input.userAgent ??
    (typeof navigator !== 'undefined' && typeof navigator.userAgent === 'string'
      ? navigator.userAgent
      : 'unknown')
  const now =
    input.now instanceof Date && !Number.isNaN(input.now.getTime()) ? input.now : new Date()

  const record: DiagnosticRecord = {
    buildId: input.buildId ?? BUILD_ID,
    at: now.toISOString(),
    provider: String(input.provider).slice(0, 200),
    model: String(input.model).slice(0, 200),
    kind,
    detail,
    attempts,
    attemptMs,
    userAgent: userAgent.slice(0, 300),
  }
  const requestId = safeToken(aiError?.requestId)
  if (requestId !== undefined) record.requestId = requestId
  if (status !== undefined) record.status = status
  if (responseBytes !== undefined) record.responseBytes = responseBytes
  if (truncated !== undefined) record.truncated = truncated
  return record
}
