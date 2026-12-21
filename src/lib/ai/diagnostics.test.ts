import { describe, expect, it } from 'vitest'
import { AiRequestError, type AiErrorKind } from '../ui/errorCopy'
import {
  DIAGNOSTIC_RECORD_LIMIT,
  appendDiagnosticRecord,
  buildDiagnosticRecord,
  type DiagnosticRecord,
} from './diagnostics'

const now = new Date('2026-12-17T12:00:00.000Z')
const context = {
  provider: 'openrouter',
  model: 'openrouter/auto',
  buildId: 'abc123',
  now,
  userAgent: 'TestAgent/1.0',
}

describe('diagnostic record builder', () => {
  it('builds a complete record for every error kind', () => {
    const kinds: AiErrorKind[] = [
      'missing-key',
      'missing-proxy',
      'invalid-proxy',
      'invalid-key',
      'rate-limit',
      'model',
      'network',
      'provider',
      'format',
      'content',
      'timeout',
      'blocked',
      'unknown',
    ]

    for (const kind of kinds) {
      const error = new AiRequestError(kind, 'sensitive message sk-test 猫が好きです。', {
        detail: 'schema',
        status: 400,
        attempts: 2,
        attemptMs: [12, 34],
        responseBytes: 120,
        truncated: true,
      })
      const record = buildDiagnosticRecord({ ...context, error })

      expect(record).toEqual({
        buildId: 'abc123',
        at: now.toISOString(),
        provider: 'openrouter',
        model: 'openrouter/auto',
        kind,
        detail: 'schema',
        status: 400,
        attempts: 2,
        attemptMs: [12, 34],
        responseBytes: 120,
        truncated: true,
        userAgent: 'TestAgent/1.0',
      })
    }
  })

  it('normalizes unsafe details and never copies message, sentence, or key', () => {
    const secret = 'sk-or-v1-secret'
    const sentence = '猫が好きです。'
    const error = new AiRequestError('provider', `body echoed ${sentence} ${secret}`, {
      detail: `${sentence} ${secret} Authorization: Bearer ${secret}`,
      status: 400,
    })

    const record = buildDiagnosticRecord({ ...context, error })
    const json = JSON.stringify(record)

    expect(record.detail).toBe('provider')
    expect(json).not.toContain(sentence)
    expect(json).not.toContain(secret)
    expect(json).not.toContain('Authorization')
  })

  it('normalizes unknown failures, caps fields, and sanitizes timings', () => {
    const record = buildDiagnosticRecord({
      ...context,
      provider: 'p'.repeat(250),
      model: 'm'.repeat(250),
      error: new Error('raw sk-secret'),
      attemptMs: [10.4, -1, Number.NaN, 5.6],
      responseBytes: -5,
      truncated: true,
    })
    const json = JSON.stringify(record)

    expect(record.kind).toBe('unknown')
    expect(record.detail).toBe('unknown')
    expect(record.attempts).toBe(2)
    expect(record.attemptMs).toEqual([10, 6])
    expect(record.responseBytes).toBeUndefined()
    expect(record.status).toBeUndefined()
    expect(record.truncated).toBe(true)
    expect(record.provider).toHaveLength(200)
    expect(record.model).toHaveLength(200)
    expect(json).not.toContain('sk-secret')
    expect(json).not.toContain('raw')
  })

  it('defaults detail to kind and supports timing overrides', () => {
    const error = new AiRequestError('timeout', 'The request timed out.')
    const record = buildDiagnosticRecord({ ...context, error })

    expect(record.detail).toBe('timeout')
    expect(record.attempts).toBe(0)
    expect(record.attemptMs).toEqual([])

    const overridden = buildDiagnosticRecord({
      ...context,
      error,
      attempts: 1,
      attemptMs: [7],
    })
    expect(overridden.attempts).toBe(1)
    expect(overridden.attemptMs).toEqual([7])
  })

  it('copies a safe request id and drops unsafe ones', () => {
    const requestId = '123e4567-e89b-12d3-a456-426614174000'
    const withId = buildDiagnosticRecord({
      ...context,
      error: new AiRequestError('network', 'Failed', { requestId }),
    })
    expect(withId.requestId).toBe(requestId)

    const unsafe = buildDiagnosticRecord({
      ...context,
      error: new AiRequestError('network', 'Failed', { requestId: 'bad id 猫が好きです。' }),
    })
    expect(unsafe.requestId).toBeUndefined()
    expect(JSON.stringify(unsafe)).not.toContain('猫が好きです。')
  })
})

describe('diagnostic record ring', () => {
  function record(id: string): DiagnosticRecord {
    return buildDiagnosticRecord({
      ...context,
      error: new AiRequestError('unknown', id),
      buildId: id,
    })
  }

  it('keeps the newest three records without mutating the input array', () => {
    const initial = [record('a'), record('b')]
    const afterOne = appendDiagnosticRecord(initial, record('c'))

    expect(initial.map((entry) => entry.buildId)).toEqual(['a', 'b'])
    expect(afterOne.map((entry) => entry.buildId)).toEqual(['c', 'a', 'b'])

    const full = appendDiagnosticRecord(afterOne, record('d'))
    expect(full.map((entry) => entry.buildId)).toEqual(['d', 'c', 'a'])
    expect(full).toHaveLength(DIAGNOSTIC_RECORD_LIMIT)
  })

  it('store keeps the newest three records and exposes the latest', async () => {
    const globalState = globalThis as { $state?: <T>(value: T) => T }
    const previous = globalState.$state
    globalState.$state = <T>(value: T): T => value
    try {
      const store = await import('../stores/diagnostics.svelte')
      for (const id of ['a', 'b', 'c', 'd']) store.recordDiagnostic(record(id))
      expect(store.diagnosticsState.records.map((entry) => entry.buildId)).toEqual(['d', 'c', 'b'])
      expect(store.latestDiagnostic()?.buildId).toBe('d')
    } finally {
      if (previous === undefined) delete globalState.$state
      else globalState.$state = previous
    }
  })
})
