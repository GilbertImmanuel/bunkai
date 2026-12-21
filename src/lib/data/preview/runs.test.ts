import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { parseAiBreakdown } from '../../ai/breakdown'
import { SYSTEM_PROMPT, SYSTEM_PROMPT_HASH } from '../../ai/prompt'
import { chunksRebuildSentence } from '../../utils/japanese'
import { isBackupSession } from '../sessionValidation'
import { recordedRuns } from './runs'
import type { Chunk } from '../types'

function chunkSignature(chunks: Chunk[]): string {
  return chunks
    .map((chunk) =>
      [chunk.n, chunk.jp, chunk.kana, chunk.gloss, chunk.role, chunk.color].join('\u0000'),
    )
    .join('\u0001')
}

describe('recorded preview runs', () => {
  it('ships between five and ten unique, stable runs', () => {
    expect(recordedRuns.length).toBeGreaterThanOrEqual(5)
    expect(recordedRuns.length).toBeLessThanOrEqual(10)

    const ids = recordedRuns.map((run) => run.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toEqual(recordedRuns.map((_, index) => `run-${String(index + 1).padStart(2, '0')}`))
  })

  it('exports the sha256 of the current system prompt', () => {
    const currentPromptHash = createHash('sha256').update(SYSTEM_PROMPT).digest('hex')

    expect(SYSTEM_PROMPT_HASH).toBe(currentPromptHash)
  })

  it('re-parses every run through the current prompt and validator', () => {
    for (const run of recordedRuns) {
      expect(run.title?.trim(), `${run.id} title`).toBeTruthy()
      expect(run.receipt.provider, `${run.id} provider`).toBeTruthy()
      expect(run.receipt.model, `${run.id} model`).toBeTruthy()
      expect(run.receipt.promptHash, `${run.id} prompt hash`).toBe(SYSTEM_PROMPT_HASH)
      expect(Number.isNaN(Date.parse(run.receipt.generatedAt)), `${run.id} date`).toBe(false)
      expect(run.receipt.latencyMs, `${run.id} latency`).toBeGreaterThan(0)
      expect(run.receipt.inputTokens, `${run.id} input tokens`).toBeGreaterThan(0)
      expect(run.receipt.outputTokens, `${run.id} output tokens`).toBeGreaterThan(0)
      expect(Array.isArray(run.receipt.repairs), `${run.id} repairs`).toBe(true)
      expect(run.raw.trim(), `${run.id} raw output`).toBeTruthy()

      expect(isBackupSession(run.session), `${run.id} session shape`).toBe(true)
      expect(
        chunksRebuildSentence(
          run.session.chunks.map((chunk) => chunk.jp),
          run.session.sentence,
        ),
        `${run.id} chunk rebuild`,
      ).toBe(true)

      const { session: reparsed, repairs } = parseAiBreakdown(
        run.raw,
        run.session.sentence,
        new Date(run.receipt.generatedAt),
      )

      expect(run.receipt.validation, `${run.id} validation`).toBe(
        repairs.length > 0 ? 'repaired' : 'passed',
      )
      expect(run.receipt.repairs, `${run.id} repairs replay`).toEqual(repairs)
      expect(reparsed.sentence, `${run.id} sentence`).toBe(run.session.sentence)
      expect(reparsed.reading, `${run.id} reading`).toBe(run.session.reading)
      expect(reparsed.natural, `${run.id} natural`).toBe(run.session.natural)
      expect(chunkSignature(reparsed.chunks), `${run.id} chunks`).toBe(
        chunkSignature(run.session.chunks),
      )
    }
  })

  it('does not carry a key or proxy URL into the committed data', () => {
    for (const run of recordedRuns) {
      const json = JSON.stringify(run)
      expect(json, `${run.id} key`).not.toMatch(/sk-[A-Za-z0-9]/)
      expect(json, `${run.id} proxy`).not.toMatch(/127\.0\.0\.1|localhost:\d+/)
      expect(json, `${run.id} auth header`).not.toContain('Authorization')
    }
  })
})
