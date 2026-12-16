import { describe, expect, it } from 'vitest'
import {
  AiBreakdown,
  AiChunkSchema,
  ExampleSchema,
  StoredChunkSchema,
  StoredSession,
} from './schema'
import { createManualSession, sampleSessions } from './sessions'
import { isBackupSession, isSession } from './sessionValidation'
import type { Session } from './types'

function failurePaths(
  schema: {
    safeParse: (value: unknown) => {
      success: boolean
      error?: { issues: Array<{ path: PropertyKey[] }> }
    }
  },
  value: unknown,
): string[] {
  const result = schema.safeParse(value)
  if (result.success) return []
  return (result.error?.issues ?? []).map((issue) => issue.path.map(String).join('.'))
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function aiBreakdown() {
  return {
    id: 'ai-1',
    sentence: '私は学生です',
    reading: 'わたしはがくせいです',
    natural: 'I am a student.',
    raw: 'I | student | is',
    chunks: [
      {
        n: 1,
        jp: '私は',
        kana: 'わたしは',
        gloss: 'I',
        role: 'topic',
        color: 1,
        note: 'Topic marker.',
        construction: [],
        examples: [],
      },
      {
        n: 2,
        jp: '学生です',
        kana: 'がくせいです',
        gloss: 'am a student',
        role: 'predicate',
        color: 2,
        note: 'Noun plus copula.',
        construction: [{ jp: '学生です', en: 'is a student' }],
        examples: [{ jp: '学生です。', en: 'I am a student.' }],
      },
    ],
    sentenceNote: ['Core: I am a student.'],
    createdAt: '2026-12-16T00:00:00.000Z',
    source: 'ai',
  }
}

function legacyRow() {
  return {
    id: 'legacy-1',
    sentence: 'これは本です',
    reading: '',
    natural: '',
    raw: '',
    chunks: [
      {
        n: 1,
        jp: 'これは本です',
        kana: '',
        gloss: 'this is a book',
        role: 'sentence',
        color: 1,
        note: '',
        construction: [],
        examples: [],
        futureChunkField: 'keep me',
      },
    ],
    sentenceNote: [],
    createdAt: '2025-01-01T00:00:00.000Z',
    futureField: 'keep me too',
  }
}

describe('stored session schema', () => {
  it('accepts the sample and manual sessions', () => {
    for (const session of sampleSessions) {
      expect(StoredSession.safeParse(session).success).toBe(true)
      expect(isSession(session)).toBe(true)
    }

    const manual = createManualSession('これは本です')
    expect(StoredSession.safeParse(manual).success).toBe(true)
    expect(isSession(manual)).toBe(true)
    expect(isBackupSession(manual)).toBe(true)
  })

  it('accepts a legacy row and preserves unknown fields', () => {
    const legacy = legacyRow()
    const parsed = StoredSession.parse(legacy) as Record<string, unknown>

    expect(parsed.futureField).toBe('keep me too')
    const chunks = parsed.chunks as Array<Record<string, unknown>>
    expect(chunks[0].futureChunkField).toBe('keep me')
  })

  it('accepts empty role strings and arbitrary bounded kana', () => {
    const session = clone(legacyRow())
    session.chunks[0].role = ''
    session.chunks[0].kana = 'not kana'

    expect(StoredSession.safeParse(session).success).toBe(true)
  })

  it('rejects a chunk with a missing role', () => {
    const session = clone(legacyRow())
    delete (session.chunks[0] as Partial<(typeof session.chunks)[0]>).role

    expect(failurePaths(StoredSession, session)).toEqual(['chunks.0.role'])
  })

  it('rejects an out-of-range color', () => {
    const session = clone(legacyRow())
    session.chunks[0].color = 7

    expect(StoredSession.safeParse(session).success).toBe(false)
  })

  it('rejects duplicate chunk numbers', () => {
    const session = clone(sampleSessions[0])
    session.chunks[1].n = session.chunks[0].n

    expect(failurePaths(StoredSession, session)).toContain('chunks')
  })

  it('rejects an invalid createdAt date', () => {
    const session = clone(sampleSessions[0])
    session.createdAt = 'not-a-date'

    expect(StoredSession.safeParse(session).success).toBe(false)
  })

  it('rejects unsafe example URLs and non-Tatoeba hosts on Tatoeba examples', () => {
    const session = clone(sampleSessions[0])
    const chunk = session.chunks[0] as unknown as {
      examples: Array<Record<string, unknown>>
    }
    chunk.examples = [
      { jp: '例', en: 'example', source: 'ai', url: 'http://example.com' },
      { jp: '例', en: 'example', source: 'tatoeba', url: 'https://example.com/1' },
      { jp: '例', en: 'example', source: 'tatoeba', audioUrl: 'https://example.com/a.mp3' },
      { jp: '例', en: 'example', url: 'https://user:pass@example.com' },
    ]

    const paths = failurePaths(StoredSession, session)
    expect(paths).toContain('chunks.0.examples.0.url')
    expect(paths).toContain('chunks.0.examples.1.url')
    expect(paths).toContain('chunks.0.examples.2.audioUrl')
    expect(paths).toContain('chunks.0.examples.3.url')
  })

  it('accepts valid Tatoeba and HTTPS example URLs', () => {
    const session = clone(sampleSessions[0])
    const chunk = session.chunks[0] as unknown as {
      examples: Array<Record<string, unknown>>
    }
    chunk.examples = [
      {
        jp: '例',
        en: 'example',
        source: 'tatoeba',
        url: 'https://tatoeba.org/en/sentences/show/1',
        audioUrl: 'https://audio.tatoeba.org/sentences/jpn/1.mp3',
      },
      { jp: '例', en: 'example', source: 'ai', url: 'https://example.com/1' },
    ]

    expect(StoredSession.safeParse(session).success).toBe(true)
  })

  it('rejects oversized lists and strings', () => {
    const session = clone(legacyRow())
    session.chunks[0].role = 'x'.repeat(501)
    expect(StoredSession.safeParse(session).success).toBe(false)

    const tooMany = clone(sampleSessions[0])
    tooMany.sentenceNote = Array.from({ length: 21 }, () => 'note')
    expect(StoredSession.safeParse(tooMany).success).toBe(false)
  })

  it('rejects invalid natural parts and furigana', () => {
    const badPart = clone(sampleSessions[0]) as unknown as {
      naturalParts: Array<Record<string, unknown>>
    }
    badPart.naturalParts = [{ text: 'x', chunk: -1 }]
    expect(StoredSession.safeParse(badPart).success).toBe(false)

    const badFurigana = clone(sampleSessions[0]) as unknown as {
      chunks: Array<{ furigana: Array<Record<string, unknown>> }>
    }
    badFurigana.chunks[0].furigana = [{ text: '心', kind: 'other' }]
    expect(StoredSession.safeParse(badFurigana).success).toBe(false)
  })

  it('rejects blank identity fields, invalid sources, and empty chunk lists', () => {
    const blankId = clone(sampleSessions[0])
    blankId.id = '   '
    expect(StoredSession.safeParse(blankId).success).toBe(false)

    const blankSentence = clone(sampleSessions[0])
    blankSentence.sentence = ''
    expect(StoredSession.safeParse(blankSentence).success).toBe(false)

    const badSource = clone(sampleSessions[0]) as unknown as { source: string }
    badSource.source = 'other'
    expect(StoredSession.safeParse(badSource).success).toBe(false)

    const emptyChunks = clone(sampleSessions[0])
    emptyChunks.chunks = []
    expect(StoredSession.safeParse(emptyChunks).success).toBe(false)
  })

  it('enforces the stored array and text caps', () => {
    const base = clone(sampleSessions[0])
    const baseChunk = base.chunks[0]

    const tooManyChunks = clone(base)
    tooManyChunks.chunks = Array.from({ length: 201 }, (_, index) => ({
      ...baseChunk,
      n: index + 1,
    }))
    expect(StoredSession.safeParse(tooManyChunks).success).toBe(false)

    const tooManyExamples = clone(base)
    tooManyExamples.chunks[0].examples = Array.from({ length: 21 }, () => ({
      jp: '例',
      en: 'example',
    }))
    expect(StoredSession.safeParse(tooManyExamples).success).toBe(false)

    const tooManySteps = clone(base)
    tooManySteps.chunks[0].construction = Array.from({ length: 21 }, () => ({
      jp: '形',
      en: 'form',
    }))
    expect(StoredSession.safeParse(tooManySteps).success).toBe(false)

    const badLookup = clone(base)
    badLookup.chunks[0].lookup = 'x'.repeat(101)
    expect(StoredSession.safeParse(badLookup).success).toBe(false)

    const badNote = clone(base)
    badNote.sentenceNote = Array.from({ length: 21 }, () => 'note')
    expect(StoredSession.safeParse(badNote).success).toBe(false)
  })
})

describe('AI breakdown schema', () => {
  it('accepts a valid AI breakdown', () => {
    expect(AiBreakdown.safeParse(aiBreakdown()).success).toBe(true)
  })

  it('requires a non-empty role with a field path', () => {
    const missing = clone(aiBreakdown())
    delete (missing.chunks[0] as Partial<(typeof missing.chunks)[0]>).role
    expect(failurePaths(AiBreakdown, missing)).toContain('chunks.0.role')

    const empty = clone(aiBreakdown())
    empty.chunks[0].role = '   '
    expect(failurePaths(AiBreakdown, empty)).toContain('chunks.0.role')
  })

  it('rejects non-kana readings', () => {
    const session = clone(aiBreakdown())
    session.chunks[0].kana = '私'

    expect(failurePaths(AiBreakdown, session)).toContain('chunks.0.kana')
  })

  it('accepts empty kana', () => {
    const session = clone(aiBreakdown())
    session.chunks[0].kana = ''

    expect(AiBreakdown.safeParse(session).success).toBe(true)
  })

  it('rejects an out-of-range color', () => {
    const session = clone(aiBreakdown()) as unknown as {
      chunks: Array<Record<string, unknown>>
    }
    session.chunks[0].color = 0

    expect(AiBreakdown.safeParse(session).success).toBe(false)
  })

  it('rejects more than eight chunks while the stored schema accepts them', () => {
    const stored = clone(sampleSessions[0])
    const base = stored.chunks[0]
    stored.chunks = Array.from({ length: 9 }, (_, index) => ({ ...base, n: index + 1 }))
    expect(StoredSession.safeParse(stored).success).toBe(true)

    const ai = clone(aiBreakdown())
    const aiChunk = ai.chunks[0]
    ai.chunks = Array.from({ length: 9 }, (_, index) => ({ ...aiChunk, n: index + 1 }))
    expect(failurePaths(AiBreakdown, ai)).toContain('chunks')
  })

  it('rejects an empty chunk list', () => {
    const session = clone(aiBreakdown())
    session.chunks = []

    expect(AiBreakdown.safeParse(session).success).toBe(false)
  })

  it('rejects a chunk with empty Japanese', () => {
    const session = clone(aiBreakdown())
    session.chunks[0].jp = '   '

    expect(failurePaths(AiBreakdown, session)).toContain('chunks.0.jp')
  })

  it('enforces the tighter AI list limits', () => {
    const session = clone(aiBreakdown())
    session.chunks[0].examples = Array.from({ length: 7 }, () => ({ jp: '例', en: 'ex' }))
    expect(failurePaths(AiBreakdown, session)).toContain('chunks.0.examples')

    const notes = clone(aiBreakdown())
    notes.sentenceNote = Array.from({ length: 9 }, () => 'note')
    expect(failurePaths(AiBreakdown, notes)).toContain('sentenceNote')

    const parts = clone(aiBreakdown()) as unknown as {
      naturalParts: Array<{ text: string }>
    }
    parts.naturalParts = Array.from({ length: 101 }, () => ({ text: 'x' }))
    expect(failurePaths(AiBreakdown, parts)).toContain('naturalParts')
  })

  it('requires the AI source marker', () => {
    const session = clone(aiBreakdown()) as unknown as { source: string }
    session.source = 'sample'

    expect(failurePaths(AiBreakdown, session)).toContain('source')
  })

  it('accepts the eight-chunk boundary and rejects duplicate chunk numbers', () => {
    const eight = clone(aiBreakdown())
    const baseChunk = eight.chunks[0]
    eight.chunks = Array.from({ length: 8 }, (_, index) => ({
      ...baseChunk,
      n: index + 1,
    }))
    expect(AiBreakdown.safeParse(eight).success).toBe(true)

    const duplicate = clone(aiBreakdown())
    duplicate.chunks[1].n = duplicate.chunks[0].n
    expect(failurePaths(AiBreakdown, duplicate)).toContain('chunks')
  })

  it('enforces the tighter AI nested caps', () => {
    const manySteps = clone(aiBreakdown())
    manySteps.chunks[0].construction = Array.from({ length: 13 }, () => ({
      jp: '形',
      en: 'form',
    }))
    expect(failurePaths(AiBreakdown, manySteps)).toContain('chunks.0.construction')

    const manyFurigana = clone(aiBreakdown())
    ;(manyFurigana.chunks[0] as Record<string, unknown>).furigana = Array.from(
      { length: 201 },
      () => ({ text: '心' }),
    )
    expect(failurePaths(AiBreakdown, manyFurigana)).toContain('chunks.0.furigana')

    const longLookup = clone(aiBreakdown())
    ;(longLookup.chunks[0] as Record<string, unknown>).lookup = 'x'.repeat(101)
    expect(failurePaths(AiBreakdown, longLookup)).toContain('chunks.0.lookup')
  })

  it('keeps unknown fields out of the domain types', () => {
    const session: Session = sampleSessions[0]
    const readUnknown = () => {
      // @ts-expect-error unknown session fields are not part of Session
      return session.futureField
    }
    const readChunkUnknown = () => {
      // @ts-expect-error unknown chunk fields are not part of Chunk
      return session.chunks[0].futureChunkField
    }

    expect(readUnknown()).toBeUndefined()
    expect(readChunkUnknown()).toBeUndefined()
  })
})

describe('schema field parity', () => {
  it('keeps the stored and AI session fields aligned', () => {
    const storedKeys = Object.keys(StoredSession.shape).sort()
    const aiKeys = Object.keys(AiBreakdown.shape).sort()

    expect(aiKeys).toEqual(storedKeys)
  })

  it('keeps the stored and AI chunk fields aligned', () => {
    const storedKeys = Object.keys(StoredChunkSchema.shape).sort()
    const aiKeys = Object.keys(AiChunkSchema.shape).sort()

    expect(aiKeys).toEqual(storedKeys)
  })

  it('shares the nested example schema', () => {
    expect(Object.keys(ExampleSchema.shape)).toEqual(
      expect.arrayContaining([
        'jp',
        'en',
        'source',
        'id',
        'url',
        'author',
        'license',
        'audioUrl',
        'audioAuthor',
        'audioLicense',
      ]),
    )
  })
})
