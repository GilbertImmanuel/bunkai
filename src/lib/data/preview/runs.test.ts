import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { parseAiBreakdown } from '../../ai/breakdown'
import { SYSTEM_PROMPT, SYSTEM_PROMPT_HASH } from '../../ai/prompt'
import { chunksRebuildSentence } from '../../utils/japanese'
import { isBackupSession } from '../sessionValidation'
import { getLoadedRun, loadRecordedRun, recordedSummaries } from './runs'
import type { Chunk } from '../types'
import type { RecordedRun } from './types'

function chunkSignature(chunks: Chunk[]): string {
  return chunks
    .map((chunk) =>
      [chunk.n, chunk.jp, chunk.kana, chunk.gloss, chunk.role, chunk.color].join('\u0000'),
    )
    .join('\u0001')
}

async function loadAllRuns(): Promise<RecordedRun[]> {
  const runs: RecordedRun[] = []
  for (const summary of recordedSummaries) {
    const run = await loadRecordedRun(summary.id)
    expect(run, `${summary.id} loads`).toBeDefined()
    if (run) runs.push(run)
  }
  return runs
}

describe('recorded preview runs', () => {
  it('ships between five and ten unique, stable runs', () => {
    expect(recordedSummaries.length).toBeGreaterThanOrEqual(5)
    expect(recordedSummaries.length).toBeLessThanOrEqual(10)

    const ids = recordedSummaries.map((run) => run.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toEqual(
      recordedSummaries.map((_, index) => `run-${String(index + 1).padStart(2, '0')}`),
    )
  })

  it('preloads run-01 for SSR and caches lazy runs', async () => {
    const first = recordedSummaries[0]
    expect(first, 'first summary').toBeDefined()
    expect(getLoadedRun(first.id)?.id, 'preloaded run-01').toBe(first.id)
    expect(getLoadedRun('run-missing')).toBeUndefined()
    expect(await loadRecordedRun('run-missing')).toBeUndefined()

    const run = await loadRecordedRun('run-02')
    expect(run?.id).toBe('run-02')
    expect(await loadRecordedRun('run-02')).toBe(run)
  })

  it('exports the sha256 of the current system prompt', () => {
    const currentPromptHash = createHash('sha256').update(SYSTEM_PROMPT).digest('hex')

    expect(SYSTEM_PROMPT_HASH).toBe(currentPromptHash)
  })

  it('re-parses every run through the current prompt and validator', async () => {
    const runs = await loadAllRuns()
    expect(runs).toHaveLength(recordedSummaries.length)

    for (const run of runs) {
      const summary = recordedSummaries.find((item) => item.id === run.id)
      expect(summary, `${run.id} summary`).toBeDefined()
      expect(summary?.sentence, `${run.id} summary sentence`).toBe(run.session.sentence)
      expect(summary?.natural, `${run.id} summary natural`).toBe(run.session.natural)
      expect(summary?.chunkCount, `${run.id} summary chunks`).toBe(run.session.chunks.length)
      expect(summary?.colors, `${run.id} summary colors`).toEqual(
        run.session.chunks.map((chunk) => chunk.color),
      )
      expect(summary?.validation, `${run.id} summary validation`).toBe(run.receipt.validation)
      expect(summary?.latencyMs, `${run.id} summary latency`).toBe(run.receipt.latencyMs)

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

  it('does not carry a key or proxy URL into the committed data', async () => {
    const runs = await loadAllRuns()
    for (const run of runs) {
      const json = JSON.stringify(run)
      expect(json, `${run.id} key`).not.toMatch(/sk-[A-Za-z0-9]/)
      expect(json, `${run.id} proxy`).not.toMatch(/127\.0\.0\.1|localhost:\d+/)
      expect(json, `${run.id} auth header`).not.toContain('Authorization')
    }
  })
})
