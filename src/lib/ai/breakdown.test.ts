import { describe, expect, it, vi } from 'vitest'
import type { Chunk } from '../data/types'
import {
  callModel,
  normalizeProxyEndpoint,
  parseAiBreakdown,
  requestBreakdown,
  requestRecordedBreakdown,
  requestSessionEnrichment,
  testProviderConnection,
} from './breakdown'
import { BUNKAI_CLIENT_VERSION, CLIENT_VERSION_HEADER, REQUEST_ID_HEADER } from './bridgeProtocol'
import { getAiProvider } from './providers'

const breakdown = {
  reading: 'ねこが・すきです',
  natural: 'I like cats.',
  naturalParts: [
    { text: 'I ', chunk: 0 },
    { text: 'like ', chunk: 2 },
    { text: 'cats.', chunk: 1 },
  ],
  raw: 'cats | like',
  chunks: [
    {
      jp: '猫が',
      kana: 'ねこが',
      gloss: 'cats',
      role: 'subject',
      color: 1,
      lookup: '猫',
      note: '猫 is the subject.',
      construction: [{ jp: '猫 + が', en: 'cat (subject)' }],
      examples: [{ jp: '猫が好きです。', en: 'I like cats.' }],
      furigana: [{ text: '猫', reading: 'ねこ', kind: 'word' }, { text: 'が' }],
    },
    {
      jp: '好きです',
      kana: 'すきです',
      gloss: 'like',
      role: 'predicate',
      color: 2,
      lookup: '好き',
      note: '好きです is the predicate.',
      construction: [{ jp: '好き + です', en: 'like (polite)' }],
      examples: [{ jp: '音楽が好きです。', en: 'I like music.' }],
      furigana: [{ text: '好', reading: 'す', kind: 'word' }, { text: 'きです' }],
    },
  ],
  sentenceNote: ['The subject is 猫が.', '好きです is the predicate.'],
}

function openAiResponse(content: string, finishReason?: string): Response {
  return new Response(
    JSON.stringify({
      choices: [
        {
          message: { role: 'assistant', content },
          ...(finishReason ? { finish_reason: finishReason } : {}),
        },
      ],
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  )
}

function anthropicResponse(content: string): Response {
  return new Response(
    JSON.stringify({
      content: [{ type: 'text', text: content }],
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  )
}

const now = new Date('2026-11-03T12:00:00.000Z')

const missingRoleResponse = JSON.stringify({
  ...breakdown,
  chunks: [{ ...breakdown.chunks[0], role: '' }, breakdown.chunks[1]],
})

const badKanaResponse = JSON.stringify({
  ...breakdown,
  chunks: [{ ...breakdown.chunks[0], kana: '猫が' }, breakdown.chunks[1]],
})

const overflowResponse = JSON.stringify({
  ...breakdown,
  chunks: Array.from({ length: 9 }, (_, index) => ({
    ...breakdown.chunks[0],
    color: (index % 6) + 1,
    furigana: undefined,
  })),
})

function parseFailure(text: string, sentence = '猫が好きです。'): unknown {
  try {
    parseAiBreakdown(text, sentence, now)
  } catch (error) {
    return error
  }
  throw new Error('Expected parsing to fail')
}

describe('AI breakdown parsing', () => {
  it('parses fenced JSON and builds a typed session', () => {
    const { session, repairs } = parseAiBreakdown(
      `\`\`\`json\n${JSON.stringify(breakdown)}\n\`\`\``,
      '猫が好きです。',
      now,
    )

    expect(repairs).toEqual(['trailing punctuation attached'])
    expect(session.sentence).toBe('猫が好きです。')
    expect(session.source).toBe('ai')
    expect(session.chunks).toHaveLength(2)
    expect(session.chunks.map((chunk) => chunk.n)).toEqual([1, 2])
    expect(session.chunks.map((chunk) => chunk.color)).toEqual([1, 2])
    expect(session.natural).toBe('I like cats.')
    expect(session.naturalParts).toEqual([
      { text: 'I ' },
      { text: 'like ', chunk: 2 },
      { text: 'cats.', chunk: 1 },
    ])
    expect(session.chunks[0].furigana).toEqual([
      { text: '猫', reading: 'ねこ', kind: 'word' },
      { text: 'が' },
    ])
    expect(session.chunks[0].lookup).toBe('猫')
    expect(session.chunks[1].lookup).toBe('好き')
    expect(session.chunks[1].furigana).toEqual([
      { text: '好', reading: 'す', kind: 'word' },
      { text: 'きです。' },
    ])
    expect(session.raw).toBe('cats | like')
    expect(session.sentenceNote).toHaveLength(2)
    expect(session.chunks.at(-1)?.jp).toBe('好きです。')
    expect(session.createdAt).toBe(now.toISOString())
    expect(session.id).toBe(`ai-${now.getTime()}`)
  })

  it('trims a lookup and omits an empty one', () => {
    const { session } = parseAiBreakdown(
      JSON.stringify({
        ...breakdown,
        chunks: [
          { ...breakdown.chunks[0], lookup: '  猫  ' },
          { ...breakdown.chunks[1], lookup: '   ' },
        ],
      }),
      '猫が好きです。',
      now,
    )

    expect(session.chunks[0].lookup).toBe('猫')
    expect(session.chunks[1].lookup).toBeUndefined()
  })

  it('falls back to a plain natural translation when parts do not match', () => {
    const { session, repairs } = parseAiBreakdown(
      JSON.stringify({
        ...breakdown,
        naturalParts: [{ text: 'I like', chunk: 1 }],
      }),
      '猫が好きです。',
      now,
    )

    expect(session.natural).toBe('I like cats.')
    expect(session.naturalParts).toBeUndefined()
    expect(repairs).toContain('naturalParts dropped')
  })

  it('drops furigana that does not cover the chunk text', () => {
    const { session, repairs } = parseAiBreakdown(
      JSON.stringify({
        ...breakdown,
        chunks: breakdown.chunks.map((chunk, index) =>
          index === 0
            ? { ...chunk, furigana: [{ text: '猫', reading: 'ねこ', kind: 'word' }] }
            : chunk,
        ),
      }),
      '猫が好きです。',
      now,
    )

    expect(session.chunks[0].furigana).toBeUndefined()
    expect(session.chunks[1].furigana).toHaveLength(2)
    expect(repairs).toContain('chunk 1: furigana dropped')
  })

  it('keeps matching parts but drops unknown chunk references', () => {
    const { session, repairs } = parseAiBreakdown(
      JSON.stringify({
        ...breakdown,
        naturalParts: [
          { text: 'I like ', chunk: 0 },
          { text: 'cats.', chunk: 99 },
        ],
      }),
      '猫が好きです。',
      now,
    )

    expect(session.naturalParts).toEqual([{ text: 'I like ' }, { text: 'cats.' }])
    expect(repairs).toContain('naturalParts adjusted')
  })

  it('repairs missing spaces between natural parts', () => {
    const { session, repairs } = parseAiBreakdown(
      JSON.stringify({
        ...breakdown,
        naturalParts: [
          { text: 'I', chunk: 0 },
          { text: 'like', chunk: 2 },
          { text: 'cats.', chunk: 1 },
        ],
      }),
      '猫が好きです。',
      now,
    )

    expect(session.naturalParts).toEqual([
      { text: 'I' },
      { text: ' like', chunk: 2 },
      { text: ' cats.', chunk: 1 },
    ])
    expect(repairs).toContain('naturalParts adjusted')
  })

  it('records color fallback, trailing punctuation, and raw gloss repairs', () => {
    const { session, repairs } = parseAiBreakdown(
      JSON.stringify({
        ...breakdown,
        raw: '',
        chunks: [
          { ...breakdown.chunks[0], color: 9 },
          { ...breakdown.chunks[1], jp: '好きです', kana: 'すきです' },
        ],
      }),
      '猫が好きです。',
      now,
    )

    expect(session.chunks[0].color).toBe(1)
    expect(session.chunks[1].jp).toBe('好きです。')
    expect(session.raw).toBe('cats | like')
    expect(repairs).toEqual(
      expect.arrayContaining([
        'chunk 1: color defaulted',
        'trailing punctuation attached',
        'raw gloss rebuilt from chunks',
      ]),
    )
  })

  it('returns no repairs for a clean payload with complete punctuation', () => {
    const { session, repairs } = parseAiBreakdown(
      JSON.stringify({
        ...breakdown,
        chunks: [
          breakdown.chunks[0],
          {
            ...breakdown.chunks[1],
            jp: '好きです。',
            kana: 'すきです。',
            furigana: [{ text: '好', reading: 'す', kind: 'word' }, { text: 'きです。' }],
          },
        ],
      }),
      '猫が好きです。',
      now,
    )

    expect(session.chunks[1].jp).toBe('好きです。')
    expect(repairs).toEqual([])
  })

  it('salvages valid chunks after more than 200 skipped raw entries', () => {
    const skipped = Array.from({ length: 199 }, () => ({ jp: '' }))
    const { session, repairs } = parseAiBreakdown(
      JSON.stringify({
        ...breakdown,
        chunks: [
          ...skipped,
          breakdown.chunks[0],
          {
            ...breakdown.chunks[1],
            jp: '好きです。',
            kana: 'すきです。',
            furigana: [{ text: '好', reading: 'す', kind: 'word' }, { text: 'きです。' }],
          },
        ],
      }),
      '猫が好きです。',
      now,
    )

    expect(session.chunks).toHaveLength(2)
    expect(repairs).toContain('raw chunk 199: skipped')
  })

  it('records dropped natural parts when natural is empty', () => {
    const { session, repairs } = parseAiBreakdown(
      JSON.stringify({
        ...breakdown,
        natural: '',
        naturalParts: [{ text: 'later', chunk: 1 }],
        chunks: [
          breakdown.chunks[0],
          {
            ...breakdown.chunks[1],
            jp: '好きです。',
            kana: 'すきです。',
            furigana: [{ text: '好', reading: 'す', kind: 'word' }, { text: 'きです。' }],
          },
        ],
      }),
      '猫が好きです。',
      now,
    )

    expect(session.naturalParts).toBeUndefined()
    expect(repairs).toContain('naturalParts dropped')
  })

  it('records dropped malformed entries across nested fields and notes', () => {
    const { repairs } = parseAiBreakdown(
      JSON.stringify({
        ...breakdown,
        naturalParts: [null, { text: 'I like cats.', chunk: 1 }],
        sentenceNote: 'Core: one note.',
        chunks: [
          {
            ...breakdown.chunks[0],
            jp: '猫が。',
            furigana: [{ text: '猫', reading: 'ねこ', kind: 'word' }, { text: 'が' }],
            construction: [null, { jp: '猫 + が', en: 'cat (subject)' }],
            examples: [null, { jp: '猫が好きです。', en: 'I like cats.' }],
          },
        ],
      }),
      '猫が。',
      now,
    )

    expect(repairs).toEqual(
      expect.arrayContaining([
        'chunk 1: furigana punctuation repaired',
        'naturalParts adjusted',
        'chunk 1: construction adjusted',
        'chunk 1: examples adjusted',
        'sentenceNote adjusted',
      ]),
    )
  })

  it('records furigana and note adjustments plus defaulted nested fields', () => {
    const { repairs } = parseAiBreakdown(
      JSON.stringify({
        ...breakdown,
        sentenceNote: ['Core: one note.', 42],
        chunks: [
          {
            ...breakdown.chunks[0],
            furigana: [
              { text: '猫', reading: 123, kind: 'word' },
              { text: 'が', reading: 'が' },
            ],
            construction: null,
            examples: 'missing',
          },
          {
            ...breakdown.chunks[1],
            jp: '好きです。',
            kana: 'すきです。',
            furigana: [{ text: '好', reading: 'す', kind: 'word' }, { text: 'きです。' }],
          },
        ],
      }),
      '猫が好きです。',
      now,
    )

    expect(repairs).toEqual(
      expect.arrayContaining([
        'chunk 1: furigana adjusted',
        'chunk 1: construction defaulted',
        'chunk 1: examples defaulted',
        'sentenceNote adjusted',
      ]),
    )
  })

  it('rejects malformed model output', () => {
    expect(parseFailure('not json')).toMatchObject({
      kind: 'format',
      detail: 'invalid-format',
    })
    expect(parseFailure('{"chunks":[]}')).toMatchObject({
      kind: 'format',
      detail: 'no-chunks',
      message: expect.stringContaining('no usable chunks'),
    })
  })

  it('rejects non-Japanese chunks', () => {
    const error = parseFailure(
      JSON.stringify({
        ...breakdown,
        chunks: [{ ...breakdown.chunks[0], jp: 'cats', kana: '' }, breakdown.chunks[1]],
      }),
    )

    expect(error).toMatchObject({
      kind: 'content',
      detail: 'non-japanese-chunk',
      message: expect.stringContaining('not Japanese'),
    })
  })

  it('reports schema field paths for invalid kana and missing roles', () => {
    expect(
      parseFailure(
        JSON.stringify({
          ...breakdown,
          chunks: [{ ...breakdown.chunks[0], kana: '猫が' }, breakdown.chunks[1]],
        }),
      ),
    ).toMatchObject({
      kind: 'format',
      detail: 'schema',
      issues: ['chunks.0.kana'],
    })

    expect(
      parseFailure(
        JSON.stringify({
          ...breakdown,
          chunks: [{ ...breakdown.chunks[0], role: '' }, breakdown.chunks[1]],
        }),
      ),
    ).toMatchObject({
      kind: 'format',
      detail: 'schema',
      issues: ['chunks.0.role'],
      message: expect.stringContaining('chunks.0.role'),
    })
  })

  it('reports chunk overflow as a field-path format failure', () => {
    const error = parseFailure(overflowResponse, '猫が'.repeat(9))

    expect(error).toMatchObject({
      kind: 'format',
      detail: 'chunk-overflow',
      issues: ['chunks'],
      message: expect.stringContaining('too many chunks'),
    })
  })

  it('rejects chunks that do not rebuild the sentence or a non-Japanese input', () => {
    expect(
      parseFailure(
        JSON.stringify({
          ...breakdown,
          chunks: [breakdown.chunks[0], { ...breakdown.chunks[1], jp: '好き' }],
        }),
      ),
    ).toMatchObject({
      kind: 'content',
      detail: 'rebuild',
      message: expect.stringContaining('do not rebuild the sentence'),
    })

    expect(parseFailure(JSON.stringify(breakdown), 'Hello world.')).toMatchObject({
      kind: 'content',
      detail: 'invalid-input',
    })
  })

  it('drops capped furigana instead of keeping stale segments when punctuation attaches', () => {
    const jp = '猫が'.repeat(99) + '猫猫'
    const furigana = Array.from(jp, (char) =>
      char === '猫' ? { text: char, reading: 'ねこ', kind: 'word' } : { text: char },
    )
    expect(furigana).toHaveLength(200)

    const { session, repairs } = parseAiBreakdown(
      JSON.stringify({
        reading: 'ねこが・すきです',
        natural: 'I like cats.',
        raw: 'cats',
        chunks: [
          {
            jp,
            kana: 'ねこがねこが',
            gloss: 'cats',
            role: 'subject',
            color: 1,
            note: '',
            construction: [],
            examples: [],
            furigana,
          },
        ],
        sentenceNote: [],
      }),
      `${jp}。`,
      now,
    )

    expect(session.chunks[0].jp).toBe(`${jp}。`)
    expect(session.chunks[0].furigana).toBeUndefined()
    expect(repairs).toContain('chunk 1: furigana dropped')
  })

  it('rejects a non-kana sentence reading', () => {
    expect(parseFailure(JSON.stringify({ ...breakdown, reading: 'not kana' }))).toMatchObject({
      kind: 'content',
      detail: 'invalid-reading',
      message: expect.stringContaining('reading'),
    })
  })

  it('labels color repairs by normalized chunk number when raw chunks are skipped', () => {
    const { repairs } = parseAiBreakdown(
      JSON.stringify({
        ...breakdown,
        chunks: [{ jp: '' }, { ...breakdown.chunks[0], color: 9 }, breakdown.chunks[1]],
      }),
      '猫が好きです。',
      now,
    )

    expect(repairs).toContain('chunk 1: color defaulted')
  })

  it('checks sentence rebuild before the reading kana check', () => {
    expect(
      parseFailure(
        JSON.stringify({
          ...breakdown,
          reading: 'not kana',
          chunks: [breakdown.chunks[0], { ...breakdown.chunks[1], jp: '好き' }],
        }),
      ),
    ).toMatchObject({ kind: 'content', detail: 'rebuild' })
  })
})

describe('AI provider requests', () => {
  it('calls the OpenRouter endpoint with a bearer key and returns a session', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => openAiResponse(JSON.stringify(breakdown)))

    const session = await requestBreakdown({
      providerId: 'openrouter',
      model: 'openrouter/auto',
      key: 'sk-or-test',
      sentence: '猫が好きです。',
      fetchImpl: fetchMock,
      now,
    })

    expect(session.chunks).toHaveLength(2)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions')
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer sk-or-test')
    expect((init?.headers as Record<string, string>)['X-OpenRouter-Title']).toBe('Bunkai')
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>
    expect(body.max_completion_tokens).toBe(32000)
    expect(body.max_tokens).toBeUndefined()
    expect(body.response_format).toEqual({ type: 'json_object' })
  })

  it('returns raw text, usage and latency for recorded runs', async () => {
    const fetchMock = vi.fn<typeof fetch>(
      async () =>
        new Response(
          JSON.stringify({
            choices: [{ message: { role: 'assistant', content: JSON.stringify(breakdown) } }],
            usage: { prompt_tokens: 123, completion_tokens: 456, total_tokens: 579 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    )

    const recorded = await requestRecordedBreakdown({
      providerId: 'openrouter',
      model: 'openrouter/auto',
      key: 'sk-or-test',
      sentence: '猫が好きです。',
      fetchImpl: fetchMock,
      now,
    })

    expect(recorded.session.chunks).toHaveLength(2)
    expect(recorded.raw).toContain('"chunks"')
    expect(recorded.repairs).toContain('trailing punctuation attached')
    expect(recorded.usage).toEqual({ inputTokens: 123, outputTokens: 456 })
    expect(recorded.latencyMs).toBeGreaterThanOrEqual(0)
  })

  it('sends OpenCode requests to the supplied proxy endpoint', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => openAiResponse(JSON.stringify(breakdown)))

    await requestBreakdown({
      providerId: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'opencode-test',
      proxyUrl: 'http://127.0.0.1:8787/v1/chat/completions',
      sentence: '猫が好きです。',
      fetchImpl: fetchMock,
    })

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('http://127.0.0.1:8787/v1/chat/completions')
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer opencode-test')
  })

  it('accepts an OpenCode proxy base URL and appends the chat path', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => openAiResponse(JSON.stringify(breakdown)))

    await requestBreakdown({
      providerId: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'opencode-test',
      proxyUrl: 'http://127.0.0.1:8787/v1/',
      sentence: '猫が好きです。',
      fetchImpl: fetchMock,
    })

    const [url] = fetchMock.mock.calls[0]
    expect(url).toBe('http://127.0.0.1:8787/v1/chat/completions')
  })

  it('rejects unsafe proxy endpoints', () => {
    expect(() => normalizeProxyEndpoint('//evil.example/v1')).toThrowError(/localhost|same-origin/)
    expect(() => normalizeProxyEndpoint('http://evil.example/v1')).toThrowError(
      /localhost|same-origin/,
    )
    expect(() => normalizeProxyEndpoint('https://proxy.example/v1')).toThrowError(
      /localhost|same-origin/,
    )
    expect(() => normalizeProxyEndpoint('http://user:pass@127.0.0.1:8787/v1')).toThrowError(
      /username or password/,
    )
    expect(() => normalizeProxyEndpoint('http://127.0.0.1:8787/v1?x=1')).toThrowError(
      /query string/,
    )
  })

  it('canonicalizes a loopback proxy base', () => {
    expect(normalizeProxyEndpoint('http://127.0.0.1:8787/go/v1/')).toBe(
      'http://127.0.0.1:8787/go/v1/chat/completions',
    )
  })

  it('aligns canonicalized lane paths and rejects scheme-less or IPv6 custom proxies', () => {
    expect(normalizeProxyEndpoint('http://127.0.0.1:8787', 'zen')).toBe(
      'http://127.0.0.1:8787/zen/v1/chat/completions',
    )
    expect(normalizeProxyEndpoint('http://127.0.0.1:8787')).toBe(
      'http://127.0.0.1:8787/v1/chat/completions',
    )
    expect(normalizeProxyEndpoint('http://127.0.0.1:8787/go/./v1', 'zen')).toBe(
      'http://127.0.0.1:8787/zen/v1/chat/completions',
    )
    expect(normalizeProxyEndpoint('http://127.0.0.1:8787\\go\\v1', 'zen')).toBe(
      'http://127.0.0.1:8787/zen/v1/chat/completions',
    )
    expect(() => normalizeProxyEndpoint('http://127.0.0.1:8787/v1?x=/go/v1', 'zen')).toThrowError(
      /query string/,
    )
    expect(() => normalizeProxyEndpoint('127.0.0.1:8787/go/v1')).toThrowError(/not a valid URL/)
    expect(() => normalizeProxyEndpoint('http://[::1]:8787/go/v1')).toThrowError(
      /localhost|same-origin/,
    )
  })

  it('accepts a same-origin proxy path when running in a browser', () => {
    vi.stubGlobal('window', { location: { origin: 'https://app.example' } })
    try {
      expect(normalizeProxyEndpoint('/opencode/go/v1')).toBe(
        'https://app.example/opencode/go/v1/chat/completions',
      )
      expect(() => normalizeProxyEndpoint('https://proxy.example/v1')).toThrowError(
        /localhost|same-origin/,
      )
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('requires a proxy for OpenCode', async () => {
    const fetchMock = vi.fn<typeof fetch>()

    await expect(
      requestBreakdown({
        providerId: 'opencode',
        model: 'deepseek-v4.1-flash',
        key: 'opencode-test',
        sentence: '猫が好きです。',
        fetchImpl: fetchMock,
      }),
    ).rejects.toMatchObject({ kind: 'missing-proxy' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('sends OpenCode-specific headers, token field and shared max budget', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => openAiResponse(JSON.stringify(breakdown)))

    await requestBreakdown({
      providerId: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'opencode-test',
      proxyUrl: 'http://127.0.0.1:8787/go/v1',
      sentence: '猫が好きです。',
      fetchImpl: fetchMock,
    })

    const [url, init] = fetchMock.mock.calls[0]
    const headers = init?.headers as Record<string, string>
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>
    expect(url).toBe('http://127.0.0.1:8787/go/v1/chat/completions')
    expect(headers[CLIENT_VERSION_HEADER]).toBe(BUNKAI_CLIENT_VERSION)
    expect(headers[REQUEST_ID_HEADER]).toMatch(/^[A-Za-z0-9._-]{1,64}$/)
    expect(body.max_tokens).toBe(32000)
    expect(body.max_completion_tokens).toBeUndefined()
  })

  it('uses fresh request ids for each repair attempt and sends the plan route by default', async () => {
    vi.stubGlobal('window', { location: { origin: 'http://localhost:4173' } })
    try {
      const ids: string[] = []
      const urls: string[] = []
      const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
        urls.push(String(input))
        ids.push((init?.headers as Record<string, string>)[REQUEST_ID_HEADER] ?? '')
        const response =
          ids.length === 1
            ? openAiResponse(missingRoleResponse)
            : openAiResponse(JSON.stringify(breakdown))
        response.headers.set('x-bunkai-bridge', '1')
        return response
      })

      const session = await requestBreakdown({
        providerId: 'opencode',
        model: 'deepseek-v4.1-flash',
        key: 'opencode-test',
        opencodePlan: 'zen',
        sentence: '猫が好きです。',
        fetchImpl: fetchMock,
      })

      expect(session.chunks).toHaveLength(2)
      expect(fetchMock).toHaveBeenCalledTimes(2)
      expect(urls).toEqual([
        'http://localhost:4173/opencode/zen/v1/chat/completions',
        'http://localhost:4173/opencode/zen/v1/chat/completions',
      ])
      expect(ids[0]).toMatch(/^[A-Za-z0-9._-]{1,64}$/)
      expect(ids[1]).toMatch(/^[A-Za-z0-9._-]{1,64}$/)
      expect(ids[0]).not.toBe(ids[1])
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('uses the built-in Go route when the proxy field is blank', async () => {
    vi.stubGlobal('window', { location: { origin: 'http://localhost:4173' } })
    try {
      const fetchMock = vi.fn<typeof fetch>(async () => {
        const response = openAiResponse(JSON.stringify(breakdown))
        response.headers.set('x-bunkai-bridge', '1')
        return response
      })

      await requestBreakdown({
        providerId: 'opencode',
        model: 'deepseek-v4.1-flash',
        key: 'opencode-test',
        sentence: '猫が好きです。',
        fetchImpl: fetchMock,
      })

      expect(fetchMock.mock.calls[0][0]).toBe(
        'http://localhost:4173/opencode/go/v1/chat/completions',
      )
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('maps an unavailable built-in bridge to a missing-proxy error with its request id', async () => {
    vi.stubGlobal('window', { location: { origin: 'http://localhost:4173' } })
    try {
      const htmlResponse = new Response('<html>not found</html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      })
      const error = await requestBreakdown({
        providerId: 'opencode',
        model: 'deepseek-v4.1-flash',
        key: 'opencode-test',
        sentence: '猫が好きです。',
        fetchImpl: vi.fn<typeof fetch>(async () => htmlResponse),
      }).catch((reason: unknown) => reason)

      expect(error).toMatchObject({
        kind: 'missing-proxy',
        detail: 'bridge-unavailable',
        status: 200,
        attempts: 1,
      })
      const requestId = (error as { requestId?: string }).requestId
      expect(requestId).toMatch(/^[A-Za-z0-9._-]{1,64}$/)
      expect((error as Error).message).toContain('bun run proxy')
      expect((error as Error).message).toContain(requestId ?? 'missing-id')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('maps a bridge 502 to an offline-aware provider error with a reference id', async () => {
    const fetchMock = vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify({ error: { code: 'upstream-unreachable' } }), {
          status: 502,
          headers: { 'content-type': 'application/json' },
        }),
    )
    const error = await requestBreakdown({
      providerId: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'opencode-test',
      proxyUrl: 'http://127.0.0.1:8787/go/v1',
      sentence: '猫が好きです。',
      fetchImpl: fetchMock,
    }).catch((reason: unknown) => reason)

    expect(error).toMatchObject({
      kind: 'provider',
      detail: 'http-502',
      status: 502,
      attempts: 1,
    })
    const requestId = (error as { requestId?: string }).requestId
    expect(requestId).toMatch(/^[A-Za-z0-9._-]{1,64}$/)
    expect((error as Error).message).toContain('internet connection')
    expect((error as Error).message).toContain(requestId ?? 'missing-id')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('maps proxy network failures to a reference id and the bridge copy', async () => {
    const error = await requestBreakdown({
      providerId: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'opencode-test',
      proxyUrl: 'http://127.0.0.1:8787/go/v1',
      sentence: '猫が好きです。',
      fetchImpl: vi.fn<typeof fetch>(async () => {
        throw new TypeError('Failed to fetch')
      }),
    }).catch((reason: unknown) => reason)

    expect(error).toMatchObject({ kind: 'network', detail: 'proxy-network' })
    const requestId = (error as { requestId?: string }).requestId
    expect(requestId).toMatch(/^[A-Za-z0-9._-]{1,64}$/)
    expect((error as Error).message).toContain('OpenCode bridge')
    expect((error as Error).message).toContain(requestId ?? 'missing-id')
  })

  it('keeps upstream 404 passthrough as a model error when the bridge handled it', async () => {
    vi.stubGlobal('window', { location: { origin: 'http://localhost:4173' } })
    try {
      const error = await requestBreakdown({
        providerId: 'opencode',
        model: 'does-not-exist',
        key: 'opencode-test',
        sentence: '猫が好きです。',
        fetchImpl: vi.fn<typeof fetch>(
          async () =>
            new Response(JSON.stringify({ error: { code: 'upstream-http-error' } }), {
              status: 404,
              headers: {
                'content-type': 'application/json',
                'x-bunkai-bridge': '1',
                'x-bunkai-bridge-error': 'upstream-http-error',
              },
            }),
        ),
      }).catch((reason: unknown) => reason)

      expect(error).toMatchObject({ kind: 'model', detail: 'http-404', status: 404, attempts: 1 })
      const requestId = (error as { requestId?: string }).requestId
      expect(requestId).toMatch(/^[A-Za-z0-9._-]{1,64}$/)
      expect((error as Error).message).toContain(requestId ?? 'missing-id')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('maps a bridge response-too-large failure to a format error', async () => {
    const error = await requestBreakdown({
      providerId: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'opencode-test',
      proxyUrl: 'http://127.0.0.1:8787/go/v1',
      sentence: '猫が好きです。',
      fetchImpl: vi.fn<typeof fetch>(
        async () =>
          new Response(JSON.stringify({ error: { code: 'response-too-large' } }), {
            status: 502,
            headers: {
              'content-type': 'application/json',
              'x-bunkai-bridge': '1',
              'x-bunkai-bridge-error': 'response-too-large',
            },
          }),
      ),
    }).catch((reason: unknown) => reason)

    expect(error).toMatchObject({
      kind: 'format',
      detail: 'response-too-large',
      status: 502,
      attempts: 1,
    })
    expect((error as Error).message).toContain('too much data')
  })

  it('maps a local guard rejection without the bridge marker to bridge-unavailable', async () => {
    vi.stubGlobal('window', { location: { origin: 'http://localhost:4173' } })
    try {
      const error = await requestBreakdown({
        providerId: 'opencode',
        model: 'deepseek-v4.1-flash',
        key: 'opencode-test',
        sentence: '猫が好きです。',
        fetchImpl: vi.fn<typeof fetch>(
          async () =>
            new Response(JSON.stringify({ error: { code: 'forbidden-origin' } }), {
              status: 403,
              headers: { 'content-type': 'application/json' },
            }),
        ),
      }).catch((reason: unknown) => reason)

      expect(error).toMatchObject({
        kind: 'missing-proxy',
        detail: 'bridge-unavailable',
        status: 403,
      })
      expect((error as Error).message).toContain('bun run proxy')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('attaches the request id to OpenCode parse failures after a successful response', async () => {
    const error = await requestBreakdown({
      providerId: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'opencode-test',
      proxyUrl: 'http://127.0.0.1:8787/go/v1',
      sentence: '猫が好きです。',
      fetchImpl: vi.fn<typeof fetch>(async () => openAiResponse('not valid json')),
    }).catch((reason: unknown) => reason)

    expect(error).toMatchObject({ kind: 'format', detail: 'invalid-format', attempts: 1 })
    const requestId = (error as { requestId?: string }).requestId
    expect(requestId).toMatch(/^[A-Za-z0-9._-]{1,64}$/)
    expect((error as Error).message).toContain(`Reference: ${requestId}.`)
  })

  it('attaches the request id to OpenCode enrichment parse failures', async () => {
    const error = await requestSessionEnrichment({
      providerId: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'opencode-test',
      proxyUrl: 'http://127.0.0.1:8787/go/v1',
      sentence: '猫が好きです。',
      natural: 'I like cats.',
      chunks: breakdown.chunks as unknown as Chunk[],
      fetchImpl: vi.fn<typeof fetch>(async () => openAiResponse('{}')),
    }).catch((reason: unknown) => reason)

    expect(error).toMatchObject({ kind: 'format', detail: 'enrichment-format' })
    const requestId = (error as { requestId?: string }).requestId
    expect(requestId).toMatch(/^[A-Za-z0-9._-]{1,64}$/)
    expect((error as Error).message).toContain(`Reference: ${requestId}.`)
  })

  it('maps remaining bridge error markers and HTML proxy responses', async () => {
    const errorFor = (response: Response) =>
      requestBreakdown({
        providerId: 'opencode',
        model: 'deepseek-v4.1-flash',
        key: 'opencode-test',
        proxyUrl: 'http://127.0.0.1:8787/go/v1',
        sentence: '猫が好きです。',
        fetchImpl: vi.fn<typeof fetch>(async () => response),
      }).catch((reason: unknown) => reason)

    const marker = (status: number, code: string) =>
      new Response(JSON.stringify({ error: { code } }), {
        status,
        headers: {
          'content-type': 'application/json',
          'x-bunkai-bridge': '1',
          'x-bunkai-bridge-error': code,
        },
      })

    expect(await errorFor(marker(413, 'request-too-large'))).toMatchObject({
      kind: 'format',
      detail: 'request-too-large',
      status: 413,
    })
    expect(await errorFor(marker(403, 'origin-not-allowed'))).toMatchObject({
      kind: 'network',
      detail: 'origin-not-allowed',
      status: 403,
    })
    expect(await errorFor(marker(405, 'method-not-allowed'))).toMatchObject({
      kind: 'invalid-proxy',
      detail: 'bridge-not-found',
      status: 405,
    })
    expect(await errorFor(marker(500, 'bridge-error'))).toMatchObject({
      kind: 'missing-proxy',
      detail: 'bridge-unavailable',
      status: 500,
    })

    for (const status of [403, 405]) {
      expect(
        await errorFor(
          new Response('<html>proxy missing</html>', {
            status,
            headers: { 'content-type': 'text/html' },
          }),
        ),
      ).toMatchObject({ kind: 'invalid-proxy', detail: 'bridge-unavailable', status })
    }
    expect(
      await errorFor(
        new Response('<html>spa fallback</html>', {
          status: 200,
          headers: { 'content-type': 'text/html' },
        }),
      ),
    ).toMatchObject({ kind: 'invalid-proxy', detail: 'bridge-unavailable', status: 200 })
  })

  it('rejects a blank built-in proxy on a remote origin without sending the request', async () => {
    vi.stubGlobal('window', { location: { origin: 'https://static.example' } })
    const fetchMock = vi.fn<typeof fetch>()
    try {
      const error = await requestBreakdown({
        providerId: 'opencode',
        model: 'deepseek-v4.1-flash',
        key: 'opencode-secret-key',
        sentence: '猫が好きです。',
        fetchImpl: fetchMock,
      }).catch((reason: unknown) => reason)

      expect(error).toMatchObject({ kind: 'missing-proxy', detail: 'bridge-unavailable' })
      expect((error as Error).message).toContain('bun run proxy')
      expect((error as { requestId?: string }).requestId).toBeUndefined()
      expect(fetchMock).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('maps a bridge not-found marker to an invalid-proxy error', async () => {
    const error = await requestBreakdown({
      providerId: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'opencode-test',
      proxyUrl: 'http://127.0.0.1:8787/v1',
      sentence: '猫が好きです。',
      fetchImpl: vi.fn<typeof fetch>(
        async () =>
          new Response(JSON.stringify({ error: { code: 'not-found' } }), {
            status: 404,
            headers: {
              'content-type': 'application/json',
              'x-bunkai-bridge': '1',
              'x-bunkai-bridge-error': 'not-found',
            },
          }),
      ),
    }).catch((reason: unknown) => reason)

    expect(error).toMatchObject({
      kind: 'invalid-proxy',
      detail: 'bridge-not-found',
      status: 404,
      attempts: 1,
    })
    expect((error as Error).message).toContain('/go/v1 or /zen/v1')
    const requestId = (error as { requestId?: string }).requestId
    expect(requestId).toMatch(/^[A-Za-z0-9._-]{1,64}$/)
    expect((error as Error).message).toContain(requestId ?? 'missing-id')
  })

  it('maps marker-tagged upstream 405 to a model error', async () => {
    const error = await requestBreakdown({
      providerId: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'opencode-test',
      proxyUrl: 'http://127.0.0.1:8787/go/v1',
      sentence: '猫が好きです。',
      fetchImpl: vi.fn<typeof fetch>(
        async () =>
          new Response(JSON.stringify({ error: { code: 'upstream-http-error' } }), {
            status: 405,
            headers: {
              'content-type': 'application/json',
              'x-bunkai-bridge': '1',
              'x-bunkai-bridge-error': 'upstream-http-error',
            },
          }),
      ),
    }).catch((reason: unknown) => reason)

    expect(error).toMatchObject({ kind: 'model', detail: 'http-405', status: 405, attempts: 1 })
  })

  it('maps marked local guard responses to origin and host errors', async () => {
    const originError = await requestBreakdown({
      providerId: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'opencode-test',
      proxyUrl: 'http://127.0.0.1:8787/go/v1',
      sentence: '猫が好きです。',
      fetchImpl: vi.fn<typeof fetch>(
        async () =>
          new Response(JSON.stringify({ error: { code: 'forbidden-origin' } }), {
            status: 403,
            headers: {
              'content-type': 'application/json',
              'x-bunkai-bridge': '1',
              'x-bunkai-bridge-error': 'forbidden-origin',
            },
          }),
      ),
    }).catch((reason: unknown) => reason)

    expect(originError).toMatchObject({
      kind: 'network',
      detail: 'forbidden-origin',
      status: 403,
    })
    expect((originError as Error).message).toContain('page origin')

    const hostError = await requestBreakdown({
      providerId: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'opencode-test',
      proxyUrl: 'http://127.0.0.1:8787/go/v1',
      sentence: '猫が好きです。',
      fetchImpl: vi.fn<typeof fetch>(
        async () =>
          new Response(JSON.stringify({ error: { code: 'forbidden-host' } }), {
            status: 403,
            headers: {
              'content-type': 'application/json',
              'x-bunkai-bridge': '1',
              'x-bunkai-bridge-error': 'forbidden-host',
            },
          }),
      ),
    }).catch((reason: unknown) => reason)

    expect(hostError).toMatchObject({
      kind: 'missing-proxy',
      detail: 'bridge-unavailable',
      status: 403,
    })
  })

  it('maps a proxy 404 without bridge markers to an invalid-proxy error', async () => {
    const error = await requestBreakdown({
      providerId: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'opencode-test',
      proxyUrl: 'http://127.0.0.1:8787/go/v1',
      sentence: '猫が好きです。',
      fetchImpl: vi.fn<typeof fetch>(
        async () =>
          new Response('<html>not found</html>', {
            status: 404,
            headers: { 'content-type': 'text/html' },
          }),
      ),
    }).catch((reason: unknown) => reason)

    expect(error).toMatchObject({
      kind: 'invalid-proxy',
      detail: 'bridge-unavailable',
      status: 404,
      attempts: 1,
    })
    expect((error as Error).message).toContain('Proxy base URL')
  })

  it('rejects an HTML 200 response during an OpenCode connection test', async () => {
    const error = await testProviderConnection({
      providerId: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'opencode-test',
      proxyUrl: 'http://127.0.0.1:8787/go/v1',
      fetchImpl: vi.fn<typeof fetch>(
        async () =>
          new Response('<html>spa fallback</html>', {
            status: 200,
            headers: { 'content-type': 'text/html' },
          }),
      ),
    }).catch((reason: unknown) => reason)

    expect(error).toMatchObject({ kind: 'invalid-proxy', detail: 'bridge-unavailable' })
    expect((error as Error).message).toContain('non-JSON response')
  })

  it('reports an offline network failure without blaming browser CORS', async () => {
    vi.stubGlobal('navigator', { onLine: false })
    try {
      const error = await requestBreakdown({
        providerId: 'openrouter',
        model: 'openrouter/auto',
        key: 'sk-or-test',
        sentence: '猫が好きです。',
        fetchImpl: vi.fn<typeof fetch>(async () => {
          throw new TypeError('Failed to fetch')
        }),
      }).catch((reason: unknown) => reason)

      expect(error).toMatchObject({ kind: 'network', detail: 'offline' })
      expect((error as Error).message).toContain('offline')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('reports an offline network failure for OpenCode routes with a request id', async () => {
    vi.stubGlobal('navigator', { onLine: false })
    vi.stubGlobal('window', { location: { origin: 'http://localhost:4173' } })
    try {
      for (const proxyUrl of ['', 'http://127.0.0.1:8787/go/v1']) {
        const fetchMock = vi.fn<typeof fetch>(async () => {
          throw new TypeError('Failed to fetch')
        })
        const error = await requestBreakdown({
          providerId: 'opencode',
          model: 'deepseek-v4.1-flash',
          key: 'opencode-test',
          proxyUrl,
          opencodePlan: 'go',
          sentence: '猫が好きです。',
          fetchImpl: fetchMock,
        }).catch((reason: unknown) => reason)

        expect(error).toMatchObject({ kind: 'network', detail: 'offline' })
        const requestId = (error as { requestId?: string }).requestId
        expect(requestId).toMatch(/^[A-Za-z0-9._-]{1,64}$/)
        expect((error as Error).message).toContain('offline')
        expect((error as Error).message).toContain(`Reference: ${requestId}.`)
        const headers = (fetchMock.mock.calls[0][1]?.headers ?? {}) as Record<string, string>
        expect(headers['X-Bunkai-Request-Id']).toBe(requestId)
        expect(fetchMock).toHaveBeenCalledTimes(1)
      }
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('aligns a custom bridge lane URL with the selected OpenCode plan', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => openAiResponse(JSON.stringify(breakdown)))

    await requestBreakdown({
      providerId: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'opencode-test',
      proxyUrl: 'http://127.0.0.1:8787/go/v1',
      opencodePlan: 'zen',
      sentence: '猫が好きです。',
      fetchImpl: fetchMock,
    })

    expect(fetchMock.mock.calls[0][0]).toBe('http://127.0.0.1:8787/zen/v1/chat/completions')
  })

  it('uses the Anthropic messages request shape for Claude', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (_, init) => {
      expect((init?.headers as Record<string, string>)['x-api-key']).toBe('sk-ant-test')
      expect((init?.headers as Record<string, string>)['anthropic-version']).toBe('2023-06-01')
      expect(
        (init?.headers as Record<string, string>)['anthropic-dangerous-direct-browser-access'],
      ).toBe('true')
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>
      expect(body.system).toContain('Bunkai')
      expect(body.max_tokens).toBe(32000)
      expect(body.max_completion_tokens).toBeUndefined()
      expect(body.response_format).toBeUndefined()
      return anthropicResponse(JSON.stringify(breakdown))
    })

    const session = await requestBreakdown({
      providerId: 'claude',
      model: 'claude-sonnet-4-6',
      key: 'sk-ant-test',
      sentence: '猫が好きです。',
      fetchImpl: fetchMock,
      now,
    })

    expect(session.chunks).toHaveLength(2)
    const [url] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.anthropic.com/v1/messages')
  })

  it('enriches an existing session with natural colors and furigana', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (_, init) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>
      const messages = body.messages as Array<{ role: string; content: string }>
      expect(messages[0]?.content).toContain('enrich a saved Japanese breakdown')
      expect(body.max_completion_tokens).toBe(2400)

      return openAiResponse(
        JSON.stringify({
          naturalParts: [
            { text: 'I ', chunk: 0 },
            { text: 'like ', chunk: 2 },
            { text: 'cats.', chunk: 1 },
          ],
          chunks: [
            {
              n: 1,
              furigana: [{ text: '猫', reading: 'ねこ', kind: 'word' }, { text: 'が' }],
            },
            {
              n: 2,
              furigana: [{ text: '好', reading: 'す', kind: 'word' }, { text: 'きです' }],
            },
          ],
        }),
      )
    })

    const enrichment = await requestSessionEnrichment({
      providerId: 'openrouter',
      model: 'openrouter/auto',
      key: 'sk-or-test',
      sentence: '猫が好きです。',
      natural: 'I like cats.',
      chunks: breakdown.chunks.map((chunk, index) => ({ ...chunk, n: index + 1 })) as Chunk[],
      fetchImpl: fetchMock,
    })

    expect(enrichment.naturalParts).toEqual([
      { text: 'I ' },
      { text: 'like ', chunk: 2 },
      { text: 'cats.', chunk: 1 },
    ])
    expect(enrichment.furigana).toEqual([
      {
        n: 1,
        furigana: [{ text: '猫', reading: 'ねこ', kind: 'word' }, { text: 'が' }],
      },
      {
        n: 2,
        furigana: [{ text: '好', reading: 'す', kind: 'word' }, { text: 'きです' }],
      },
    ])
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('rejects an enrichment that yields nothing usable', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      openAiResponse(JSON.stringify({ naturalParts: [{ text: 'Wrong.', chunk: 1 }] })),
    )

    await expect(
      requestSessionEnrichment({
        providerId: 'openai',
        model: 'gpt-5.2',
        key: 'sk-test',
        sentence: '猫が好きです。',
        natural: 'I like cats.',
        chunks: breakdown.chunks as Chunk[],
        fetchImpl: fetchMock,
      }),
    ).rejects.toMatchObject({ kind: 'format' })
  })

  it('rejects an oversized provider response', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => openAiResponse('x'.repeat(300 * 1024)))

    await expect(
      requestBreakdown({
        providerId: 'openai',
        model: 'gpt-5.2',
        key: 'sk-test',
        sentence: '猫が好きです。',
        fetchImpl: fetchMock,
      }),
    ).rejects.toMatchObject({
      kind: 'format',
      detail: 'response-too-large',
      message: expect.stringContaining('too much data'),
    })
  })

  it('maps auth, rate-limit, and network errors to plain-language failures', async () => {
    let authCancelled = false
    const authFetch = vi.fn<typeof fetch>(
      async () =>
        new Response(
          new ReadableStream({
            cancel() {
              authCancelled = true
            },
          }),
          { status: 401 },
        ),
    )
    await expect(
      requestBreakdown({
        providerId: 'openai',
        model: 'gpt-5.2',
        key: 'bad',
        sentence: '猫が好きです。',
        fetchImpl: authFetch,
      }),
    ).rejects.toMatchObject({
      kind: 'invalid-key',
      message: expect.stringContaining('API key was rejected'),
    })
    expect(authCancelled).toBe(true)

    const rateFetch = vi.fn<typeof fetch>(async () => new Response('', { status: 429 }))
    await expect(
      requestBreakdown({
        providerId: 'openrouter',
        model: 'openrouter/auto',
        key: 'bad',
        sentence: '猫が好きです。',
        fetchImpl: rateFetch,
      }),
    ).rejects.toMatchObject({ kind: 'rate-limit' })

    const networkFetch = vi.fn<typeof fetch>(async () => {
      throw new TypeError('Failed to fetch')
    })
    await expect(
      requestBreakdown({
        providerId: 'openai',
        model: 'gpt-5.2',
        key: 'bad',
        sentence: '猫が好きです。',
        fetchImpl: networkFetch,
      }),
    ).rejects.toMatchObject({ kind: 'network' })
  })

  it('checks a connection without logging the key', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    let cancelled = false
    const fetchMock = vi.fn<typeof fetch>(async (_, init) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>
      expect(body.max_completion_tokens).toBe(8)
      return new Response(
        new ReadableStream({
          cancel() {
            cancelled = true
          },
        }),
        { status: 200 },
      )
    })

    await testProviderConnection({
      providerId: 'openrouter',
      model: 'openrouter/auto',
      key: 'sk-or-secret-test',
      fetchImpl: fetchMock,
    })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(cancelled).toBe(true)
    expect(consoleSpy).not.toHaveBeenCalled()
    consoleSpy.mockRestore()
  })

  it('caps Anthropic connection checks with max_tokens', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (_, init) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>
      expect(body.max_tokens).toBe(8)
      return new Response('', { status: 200 })
    })

    await testProviderConnection({
      providerId: 'claude',
      model: 'claude-sonnet-4-6',
      key: 'sk-ant-test',
      fetchImpl: fetchMock,
    })

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('AI breakdown repair loop', () => {
  const options = {
    providerId: 'openai' as const,
    model: 'gpt-5.2',
    key: 'sk-test',
    sentence: '猫が好きです。',
    now,
  }

  it('repairs one field-path format failure and returns the fixed session', async () => {
    const bodies: Array<Record<string, unknown>> = []
    const fetchMock = vi.fn<typeof fetch>(async (_url, init) => {
      bodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>)
      return bodies.length === 1
        ? openAiResponse(missingRoleResponse)
        : openAiResponse(JSON.stringify(breakdown))
    })

    const session = await requestBreakdown({ ...options, fetchImpl: fetchMock })

    expect(session.chunks).toHaveLength(2)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(bodies[1]).toMatchObject({ max_completion_tokens: 32000 })
    const messages = bodies[1].messages as Array<{ role: string; content: string }>
    const repairMessage = messages.at(-1)?.content ?? ''
    expect(repairMessage).toContain('chunks.0.role')
    expect(repairMessage).toContain(missingRoleResponse)
    expect(repairMessage).toContain('Sentence to analyze:\n猫が好きです。')
  })

  it('returns the second error when the repair also fails', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(openAiResponse(missingRoleResponse))
      .mockResolvedValueOnce(openAiResponse(badKanaResponse))

    await expect(requestBreakdown({ ...options, fetchImpl: fetchMock })).rejects.toMatchObject({
      kind: 'format',
      detail: 'schema',
      issues: ['chunks.0.kana'],
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('retries a chunk overflow once with the chunks field path', async () => {
    const bodies: Array<Record<string, unknown>> = []
    const fetchMock = vi.fn<typeof fetch>(async (_url, init) => {
      bodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>)
      return openAiResponse(overflowResponse)
    })

    await expect(
      requestBreakdown({ ...options, sentence: '猫が'.repeat(9), fetchImpl: fetchMock }),
    ).rejects.toMatchObject({
      kind: 'format',
      detail: 'chunk-overflow',
      issues: ['chunks'],
      message: expect.stringContaining('too many chunks'),
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const messages = bodies[1].messages as Array<{ role: string; content: string }>
    expect(messages.at(-1)?.content).toContain('- chunks')
  })

  it('does not retry semantic rebuild failures', async () => {
    const rebuildFailure = JSON.stringify({
      ...breakdown,
      chunks: [breakdown.chunks[0], { ...breakdown.chunks[1], jp: '好き' }],
    })
    const fetchMock = vi.fn<typeof fetch>(async () => openAiResponse(rebuildFailure))

    await expect(requestBreakdown({ ...options, fetchImpl: fetchMock })).rejects.toMatchObject({
      kind: 'content',
      detail: 'rebuild',
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('does not retry format failures without field paths', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => openAiResponse('not json'))

    await expect(requestBreakdown({ ...options, fetchImpl: fetchMock })).rejects.toMatchObject({
      kind: 'format',
      detail: 'invalid-format',
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('does not retry invalid-key failures', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response('', { status: 401 }))

    await expect(requestBreakdown({ ...options, fetchImpl: fetchMock })).rejects.toMatchObject({
      kind: 'invalid-key',
      detail: 'http-401',
      status: 401,
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('does not retry rate-limit failures', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response('', { status: 429 }))

    await expect(requestBreakdown({ ...options, fetchImpl: fetchMock })).rejects.toMatchObject({
      kind: 'rate-limit',
      detail: 'http-429',
      status: 429,
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('does not retry network failures', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => {
      throw new TypeError('Failed to fetch')
    })

    await expect(requestBreakdown({ ...options, fetchImpl: fetchMock })).rejects.toMatchObject({
      kind: 'network',
      detail: 'network',
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('does not retry timeout failures and waits 300 seconds before timing out', async () => {
    vi.useFakeTimers()
    try {
      const fetchMock = vi.fn<typeof fetch>(
        (_url, init) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () =>
              reject(new DOMException('Aborted', 'AbortError')),
            )
          }),
      )
      let settled = false
      const pending = requestBreakdown({ ...options, fetchImpl: fetchMock })
        .catch((error: unknown) => error)
        .then((error) => {
          settled = true
          return error
        })

      await vi.advanceTimersByTimeAsync(299_999)
      expect(settled).toBe(false)
      await vi.advanceTimersByTimeAsync(1)
      const error = await pending

      expect(error).toMatchObject({ kind: 'timeout', detail: 'timeout' })
      expect(fetchMock).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('allows recorded breakdowns 300 seconds before timing out', async () => {
    vi.useFakeTimers()
    try {
      const fetchMock = vi.fn<typeof fetch>(
        (_url, init) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () =>
              reject(new DOMException('Aborted', 'AbortError')),
            )
          }),
      )
      let settled = false
      const pending = requestRecordedBreakdown({ ...options, fetchImpl: fetchMock })
        .catch((error: unknown) => error)
        .then((error) => {
          settled = true
          return error
        })

      await vi.advanceTimersByTimeAsync(299_999)
      expect(settled).toBe(false)
      await vi.advanceTimersByTimeAsync(1)
      expect(await pending).toMatchObject({ kind: 'timeout', detail: 'timeout' })
    } finally {
      vi.useRealTimers()
    }
  })

  it('allows enrichment 300 seconds before timing out', async () => {
    vi.useFakeTimers()
    try {
      const fetchMock = vi.fn<typeof fetch>(
        (_url, init) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () =>
              reject(new DOMException('Aborted', 'AbortError')),
            )
          }),
      )
      let settled = false
      const pending = requestSessionEnrichment({
        ...options,
        natural: 'I like cats.',
        chunks: breakdown.chunks as Chunk[],
        fetchImpl: fetchMock,
      })
        .catch((error: unknown) => error)
        .then((error) => {
          settled = true
          return error
        })

      await vi.advanceTimersByTimeAsync(299_999)
      expect(settled).toBe(false)
      await vi.advanceTimersByTimeAsync(1)
      expect(await pending).toMatchObject({ kind: 'timeout', detail: 'timeout' })
    } finally {
      vi.useRealTimers()
    }
  })

  it('does not retry policy-blocked requests and reports the policy copy', async () => {
    let violationHandler: (() => void) | undefined
    vi.stubGlobal('window', {
      addEventListener: (type: string, handler: () => void) => {
        if (type === 'securitypolicyviolation') violationHandler = handler
      },
      removeEventListener: (type: string, handler: () => void) => {
        if (type === 'securitypolicyviolation' && handler === violationHandler) {
          violationHandler = undefined
        }
      },
    })

    try {
      const fetchMock = vi.fn<typeof fetch>(async () => {
        violationHandler?.()
        throw new TypeError('Failed to fetch')
      })
      const error = await requestBreakdown({ ...options, fetchImpl: fetchMock }).catch(
        (reason: unknown) => reason,
      )

      expect(error).toMatchObject({
        kind: 'blocked',
        detail: 'blocked',
        message: expect.stringContaining('security policy'),
      })
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(violationHandler).toBeUndefined()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('does not retry length truncation and explains the sentence is too long', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => openAiResponse('', 'length'))

    await expect(requestBreakdown({ ...options, fetchImpl: fetchMock })).rejects.toMatchObject({
      kind: 'content',
      detail: 'length',
      message: expect.stringContaining('too long'),
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('normalizes Anthropic max_tokens truncation to too long without retrying', async () => {
    const fetchMock = vi.fn<typeof fetch>(
      async () =>
        new Response(
          JSON.stringify({
            content: [{ type: 'text', text: '' }],
            stop_reason: 'max_tokens',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    )

    await expect(
      requestBreakdown({
        ...options,
        providerId: 'claude',
        model: 'claude-sonnet-4-6',
        key: 'sk-ant-test',
        fetchImpl: fetchMock,
      }),
    ).rejects.toMatchObject({
      kind: 'content',
      detail: 'length',
      message: expect.stringContaining('too long'),
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('stops with the too-long error when the repair attempt is truncated', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(openAiResponse(missingRoleResponse))
      .mockResolvedValueOnce(openAiResponse('', 'length'))

    const failure = await requestBreakdown({ ...options, fetchImpl: fetchMock }).catch(
      (error: unknown) => error,
    )
    expect(failure).toMatchObject({
      kind: 'content',
      detail: 'length',
      message: expect.stringContaining('too long'),
      truncated: true,
      attempts: 2,
    })
    expect((failure as { attemptMs: number[] }).attemptMs).toHaveLength(2)
    expect((failure as { responseBytes: number }).responseBytes).toBeGreaterThan(0)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('rejects a truncated recorded breakdown as too long', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      openAiResponse(JSON.stringify(breakdown), 'length'),
    )

    await expect(
      requestRecordedBreakdown({ ...options, timeoutMs: 60_000, fetchImpl: fetchMock }),
    ).rejects.toMatchObject({
      kind: 'content',
      detail: 'length',
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('maps proxy network failures to proxy-network detail without retrying', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => {
      throw new TypeError('Failed to fetch')
    })

    await expect(
      requestBreakdown({
        ...options,
        providerId: 'opencode',
        model: 'deepseek-v4.1-flash',
        key: 'opencode-test',
        proxyUrl: 'http://127.0.0.1:8787',
        fetchImpl: fetchMock,
      }),
    ).rejects.toMatchObject({ kind: 'network', detail: 'proxy-network' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('maps body stream failures to network errors without retrying', async () => {
    const fetchMock = vi.fn<typeof fetch>(
      async () =>
        new Response(
          new ReadableStream({
            pull(controller) {
              controller.error(new TypeError('stream failed'))
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    )

    await expect(requestBreakdown({ ...options, fetchImpl: fetchMock })).rejects.toMatchObject({
      kind: 'network',
      detail: 'network',
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('does not retry empty responses without a length finish reason', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => openAiResponse('', 'stop'))

    await expect(requestBreakdown({ ...options, fetchImpl: fetchMock })).rejects.toMatchObject({
      kind: 'format',
      detail: 'empty-text',
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('attaches attempt count, timings, and response metadata to failures', async () => {
    const repairedFailure = await requestBreakdown({
      ...options,
      fetchImpl: vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(openAiResponse(missingRoleResponse))
        .mockResolvedValueOnce(openAiResponse(badKanaResponse)),
    }).catch((error: unknown) => error)

    expect(repairedFailure).toMatchObject({ attempts: 2 })
    expect((repairedFailure as { attemptMs: number[] }).attemptMs).toHaveLength(2)
    expect((repairedFailure as { responseBytes: number }).responseBytes).toBeGreaterThan(0)

    const invalidJson = await requestBreakdown({
      ...options,
      fetchImpl: vi.fn<typeof fetch>(async () => new Response('not json', { status: 200 })),
    }).catch((error: unknown) => error)

    expect(invalidJson).toMatchObject({
      detail: 'invalid-json',
      attempts: 1,
      responseBytes: 8,
    })
    expect((invalidJson as { attemptMs: number[] }).attemptMs).toHaveLength(1)

    const lengthFailure = await requestBreakdown({
      ...options,
      fetchImpl: vi.fn<typeof fetch>(async () => openAiResponse('', 'length')),
    }).catch((error: unknown) => error)

    expect(lengthFailure).toMatchObject({
      detail: 'length',
      truncated: true,
      attempts: 1,
    })
    expect((lengthFailure as { responseBytes: number }).responseBytes).toBeGreaterThan(0)

    const connectionFailure = await testProviderConnection({
      providerId: 'openrouter',
      model: 'openrouter/auto',
      key: 'sk-test',
      fetchImpl: vi.fn<typeof fetch>(async () => new Response('', { status: 401 })),
    }).catch((error: unknown) => error)

    expect(connectionFailure).toMatchObject({
      kind: 'invalid-key',
      status: 401,
      attempts: 1,
    })
    expect((connectionFailure as { attemptMs: number[] }).attemptMs).toHaveLength(1)

    const repairNetworkFailure = await requestBreakdown({
      ...options,
      fetchImpl: vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(openAiResponse(missingRoleResponse))
        .mockRejectedValueOnce(new TypeError('Failed to fetch')),
    }).catch((error: unknown) => error)

    expect(repairNetworkFailure).toMatchObject({
      kind: 'network',
      detail: 'network',
      attempts: 2,
    })
    expect((repairNetworkFailure as { attemptMs: number[] }).attemptMs).toHaveLength(2)
    expect((repairNetworkFailure as { responseBytes?: number }).responseBytes).toBeUndefined()

    const badProxyFetch = vi.fn<typeof fetch>()
    const proxyFailure = await requestBreakdown({
      ...options,
      providerId: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'opencode-test',
      proxyUrl: 'http://evil.example/v1',
      fetchImpl: badProxyFetch,
    }).catch((error: unknown) => error)

    expect(proxyFailure).toMatchObject({ kind: 'invalid-proxy', detail: 'invalid-proxy' })
    expect((proxyFailure as { attempts?: number }).attempts).toBeUndefined()
    expect(badProxyFetch).not.toHaveBeenCalled()

    const connectionProxyFailure = await testProviderConnection({
      providerId: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'opencode-test',
      proxyUrl: 'http://evil.example/v1',
      fetchImpl: badProxyFetch,
    }).catch((error: unknown) => error)

    expect(connectionProxyFailure).toMatchObject({
      kind: 'invalid-proxy',
      detail: 'invalid-proxy',
    })
    expect((connectionProxyFailure as { attempts?: number }).attempts).toBeUndefined()
    expect(badProxyFetch).not.toHaveBeenCalled()
  })

  it('splits the 300 second budget across the first attempt and repair', async () => {
    const timeoutSpy = vi.spyOn(globalThis, 'setTimeout')
    let clock = 0
    const nowSpy = vi.spyOn(Date, 'now').mockImplementation(() => clock)
    let calls = 0
    const fetchMock = vi.fn<typeof fetch>(async () => {
      calls += 1
      if (calls === 1) {
        clock = 250_000
        return openAiResponse(missingRoleResponse)
      }
      return openAiResponse(JSON.stringify(breakdown))
    })

    try {
      await requestBreakdown({ ...options, fetchImpl: fetchMock })
      expect(timeoutSpy.mock.calls.map((call) => call[1])).toEqual([300_000, 50_000])
    } finally {
      nowSpy.mockRestore()
      timeoutSpy.mockRestore()
    }
  })

  it('floors the repair deadline at 10 seconds', async () => {
    const timeoutSpy = vi.spyOn(globalThis, 'setTimeout')
    let clock = 0
    const nowSpy = vi.spyOn(Date, 'now').mockImplementation(() => clock)
    let calls = 0
    const fetchMock = vi.fn<typeof fetch>(async () => {
      calls += 1
      if (calls === 1) {
        clock = 295_000
        return openAiResponse(missingRoleResponse)
      }
      return openAiResponse(JSON.stringify(breakdown))
    })

    try {
      await requestBreakdown({ ...options, fetchImpl: fetchMock })
      expect(timeoutSpy.mock.calls.map((call) => call[1])).toEqual([300_000, 10_000])
    } finally {
      nowSpy.mockRestore()
      timeoutSpy.mockRestore()
    }
  })
})

describe('callModel transport', () => {
  it('returns OpenAI text, usage, and finish reason', async () => {
    const fetchMock = vi.fn<typeof fetch>(
      async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: { role: 'assistant', content: 'OK' },
                finish_reason: 'stop',
              },
            ],
            usage: { prompt_tokens: 10, completion_tokens: 20 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    )

    const result = await callModel({
      provider: getAiProvider('openai'),
      model: 'gpt-5.2',
      apiKey: 'sk-test',
      systemPrompt: 'System prompt',
      userMessage: 'Hello',
      maxTokens: 100,
      deadlineMs: 5_000,
      fetchImpl: fetchMock,
    })

    expect(result).toEqual({
      text: 'OK',
      usage: { input: 10, output: 20 },
      finishReason: 'stop',
      requestId: expect.any(String),
    })
  })

  it('returns Anthropic text, usage, and stop reason', async () => {
    const fetchMock = vi.fn<typeof fetch>(
      async () =>
        new Response(
          JSON.stringify({
            content: [{ type: 'text', text: 'OK' }],
            usage: { input_tokens: 11, output_tokens: 22 },
            stop_reason: 'end_turn',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    )

    const result = await callModel({
      provider: getAiProvider('claude'),
      model: 'claude-sonnet-4-6',
      apiKey: 'sk-ant-test',
      systemPrompt: 'System prompt',
      userMessage: 'Hello',
      maxTokens: 100,
      deadlineMs: 5_000,
      fetchImpl: fetchMock,
    })

    expect(result).toEqual({
      text: 'OK',
      usage: { input: 11, output: 22 },
      finishReason: 'end_turn',
      requestId: expect.any(String),
    })
  })

  it('omits usage and finish reason when the provider does not return them', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => openAiResponse('OK'))

    const result = await callModel({
      provider: { ...getAiProvider('openai'), supportsJsonMode: false },
      model: '  ',
      apiKey: 'sk-test',
      systemPrompt: 'System prompt',
      userMessage: 'Hello',
      maxTokens: 100,
      deadlineMs: 5_000,
      fetchImpl: fetchMock,
    })

    expect(result).toEqual({ text: 'OK', requestId: expect.any(String) })
    const [, init] = fetchMock.mock.calls[0]
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>
    expect(body.model).toBe('gpt-5.2')
    expect(body.response_format).toBeUndefined()
  })

  it('maps a callModel deadline timeout to a timeout error', async () => {
    const fetchMock = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          )
        }),
    )

    await expect(
      callModel({
        provider: getAiProvider('openai'),
        model: 'gpt-5.2',
        apiKey: 'sk-test',
        systemPrompt: 'System prompt',
        userMessage: 'Hello',
        maxTokens: 100,
        deadlineMs: 10,
        fetchImpl: fetchMock,
      }),
    ).rejects.toMatchObject({ kind: 'timeout' })
  })

  it('maps unreadable, empty, and provider-error responses with details', async () => {
    const base = {
      provider: getAiProvider('openai'),
      model: 'gpt-5.2',
      apiKey: 'sk-test',
      systemPrompt: 'System prompt',
      userMessage: 'Hello',
      maxTokens: 100,
      deadlineMs: 5_000,
    }
    const badJson = vi.fn<typeof fetch>(async () => new Response('not json', { status: 200 }))
    await expect(callModel({ ...base, fetchImpl: badJson })).rejects.toMatchObject({
      kind: 'format',
      detail: 'invalid-json',
    })
    const empty = vi.fn<typeof fetch>(async () => new Response('null', { status: 200 }))
    await expect(callModel({ ...base, fetchImpl: empty })).rejects.toMatchObject({
      kind: 'format',
      detail: 'empty-response',
    })
    const providerError = vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify({ choices: [{ error: { message: 'bad' } }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    )
    await expect(callModel({ ...base, fetchImpl: providerError })).rejects.toMatchObject({
      kind: 'provider',
      detail: 'provider-error',
    })
  })

  it('maps a fetch AbortError to a timeout error', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => {
      throw new DOMException('Aborted', 'AbortError')
    })

    await expect(
      callModel({
        provider: getAiProvider('openai'),
        model: 'gpt-5.2',
        apiKey: 'sk-test',
        systemPrompt: 'System prompt',
        userMessage: 'Hello',
        maxTokens: 100,
        deadlineMs: 5_000,
        fetchImpl: fetchMock,
      }),
    ).rejects.toMatchObject({ kind: 'timeout' })
  })
})
