import { z } from 'zod/mini'
import { isKanaText } from '../utils/japanese'
import {
  MAX_AI_CHUNKS,
  MAX_AI_CONSTRUCTION_STEPS,
  MAX_AI_EXAMPLES,
  MAX_AI_FURIGANA_SEGMENTS,
  MAX_AI_NATURAL_PARTS,
  MAX_AI_SENTENCE_NOTES,
  MAX_CHUNKS_PER_SESSION,
  MAX_CONSTRUCTION_STEPS,
  MAX_CREDIT_LENGTH,
  MAX_EXAMPLES_PER_CHUNK,
  MAX_FURIGANA_SEGMENTS,
  MAX_ID_LENGTH,
  MAX_LOOKUP_LENGTH,
  MAX_LONG_TEXT_LENGTH,
  MAX_NATURAL_PARTS,
  MAX_SENTENCE_NOTE_ENTRIES,
  MAX_SHORT_TEXT_LENGTH,
  MAX_TEXT_LENGTH,
  MAX_URL_LENGTH,
} from './limits'

export * from './limits'

const boundedString = (max: number) => z.string().check(z.maxLength(max))

const nonEmptyBoundedString = (max: number) =>
  z.string().check(
    z.maxLength(max),
    z.refine((value) => value.trim().length > 0, {
      message: 'Must not be empty.',
    }),
  )

const validDateString = z.string().check(
  z.maxLength(100),
  z.refine((value) => !Number.isNaN(Date.parse(value)), {
    message: 'Must be a valid date.',
  }),
)

export const ChunkColorSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
])

export const FuriganaKindSchema = z.enum(['name', 'word'])

export const ConstructionStepSchema = z.looseObject({
  jp: boundedString(MAX_SHORT_TEXT_LENGTH),
  en: boundedString(MAX_SHORT_TEXT_LENGTH),
})

export const FuriganaSegmentSchema = z.looseObject({
  text: boundedString(MAX_SHORT_TEXT_LENGTH),
  reading: z.optional(boundedString(MAX_SHORT_TEXT_LENGTH)),
  kind: z.optional(FuriganaKindSchema),
})

const integerAtLeast = (min: number) => z.number().check(z.int(), z.gte(min))

export const TranslationPartSchema = z.looseObject({
  text: boundedString(MAX_TEXT_LENGTH),
  chunk: z.optional(integerAtLeast(0)),
})

function isSafeHttpsUrl(value: string): boolean {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return false
  }

  return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password
}

function isTatoebaUrl(value: string): boolean {
  if (!isSafeHttpsUrl(value)) return false
  const host = new URL(value).hostname.toLowerCase()
  return host === 'tatoeba.org' || host.endsWith('.tatoeba.org')
}

export const ExampleSchema = z.looseObject({
  jp: boundedString(MAX_SHORT_TEXT_LENGTH),
  en: boundedString(MAX_SHORT_TEXT_LENGTH),
  source: z.optional(z.enum(['ai', 'tatoeba'])),
  id: z.optional(z.number().check(z.int(), z.positive())),
  url: z.optional(boundedString(MAX_URL_LENGTH)),
  author: z.optional(boundedString(MAX_CREDIT_LENGTH)),
  license: z.optional(boundedString(MAX_CREDIT_LENGTH)),
  audioUrl: z.optional(boundedString(MAX_URL_LENGTH)),
  audioAuthor: z.optional(boundedString(MAX_CREDIT_LENGTH)),
  audioLicense: z.optional(boundedString(MAX_CREDIT_LENGTH)),
})

function exampleListSchema(max: number) {
  return z.array(ExampleSchema).check(
    z.maxLength(max),
    z.superRefine((examples, ctx) => {
      examples.forEach((example, index) => {
        for (const field of ['url', 'audioUrl'] as const) {
          const value = example[field]
          if (value === undefined) continue
          const allowed = example.source === 'tatoeba' ? isTatoebaUrl(value) : isSafeHttpsUrl(value)
          if (!allowed) {
            ctx.addIssue({
              code: 'custom',
              path: [index, field],
              message: 'Example URLs must be safe HTTPS URLs.',
            })
          }
        }
      })
    }),
  )
}

const positiveInteger = z.number().check(z.int(), z.positive())

const kanaPattern = boundedString(MAX_SHORT_TEXT_LENGTH).check(
  z.refine((value) => value === '' || isKanaText(value), {
    message: 'Kana must contain only kana.',
  }),
)

export const StoredChunkSchema = z.looseObject({
  n: positiveInteger,
  jp: boundedString(MAX_LONG_TEXT_LENGTH),
  kana: boundedString(MAX_TEXT_LENGTH),
  gloss: boundedString(MAX_TEXT_LENGTH),
  role: boundedString(MAX_SHORT_TEXT_LENGTH),
  color: ChunkColorSchema,
  note: boundedString(MAX_TEXT_LENGTH),
  construction: z.array(ConstructionStepSchema).check(z.maxLength(MAX_CONSTRUCTION_STEPS)),
  examples: exampleListSchema(MAX_EXAMPLES_PER_CHUNK),
  furigana: z.optional(z.array(FuriganaSegmentSchema).check(z.maxLength(MAX_FURIGANA_SEGMENTS))),
  lookup: z.optional(boundedString(MAX_LOOKUP_LENGTH)),
})

export const AiChunkSchema = z.object({
  n: positiveInteger,
  jp: nonEmptyBoundedString(MAX_TEXT_LENGTH),
  kana: kanaPattern,
  gloss: boundedString(MAX_SHORT_TEXT_LENGTH),
  role: nonEmptyBoundedString(MAX_SHORT_TEXT_LENGTH),
  color: ChunkColorSchema,
  note: boundedString(MAX_TEXT_LENGTH),
  construction: z.array(ConstructionStepSchema).check(z.maxLength(MAX_AI_CONSTRUCTION_STEPS)),
  examples: exampleListSchema(MAX_AI_EXAMPLES),
  furigana: z.optional(z.array(FuriganaSegmentSchema).check(z.maxLength(MAX_AI_FURIGANA_SEGMENTS))),
  lookup: z.optional(boundedString(MAX_LOOKUP_LENGTH)),
})

function hasUniqueChunkNumbers(chunks: Array<{ n: number }>): boolean {
  const seen = new Set<number>()
  for (const chunk of chunks) {
    if (seen.has(chunk.n)) return false
    seen.add(chunk.n)
  }
  return true
}

const uniqueChunkNumbers = { message: 'Chunk numbers must be unique.' }

export const StoredSession = z.looseObject({
  id: nonEmptyBoundedString(MAX_ID_LENGTH),
  sentence: nonEmptyBoundedString(MAX_LONG_TEXT_LENGTH),
  reading: boundedString(MAX_LONG_TEXT_LENGTH),
  natural: boundedString(MAX_LONG_TEXT_LENGTH),
  naturalParts: z.optional(z.array(TranslationPartSchema).check(z.maxLength(MAX_NATURAL_PARTS))),
  raw: boundedString(MAX_LONG_TEXT_LENGTH),
  chunks: z
    .array(StoredChunkSchema)
    .check(
      z.minLength(1),
      z.maxLength(MAX_CHUNKS_PER_SESSION),
      z.refine(hasUniqueChunkNumbers, uniqueChunkNumbers),
    ),
  sentenceNote: z
    .array(boundedString(MAX_TEXT_LENGTH))
    .check(z.maxLength(MAX_SENTENCE_NOTE_ENTRIES)),
  createdAt: validDateString,
  source: z.optional(z.enum(['sample', 'manual', 'ai'])),
})

export const AiBreakdown = z.object({
  id: nonEmptyBoundedString(MAX_ID_LENGTH),
  sentence: nonEmptyBoundedString(MAX_LONG_TEXT_LENGTH),
  reading: boundedString(MAX_LONG_TEXT_LENGTH),
  natural: boundedString(MAX_LONG_TEXT_LENGTH),
  naturalParts: z.optional(z.array(TranslationPartSchema).check(z.maxLength(MAX_AI_NATURAL_PARTS))),
  raw: boundedString(MAX_LONG_TEXT_LENGTH),
  chunks: z
    .array(AiChunkSchema)
    .check(
      z.minLength(1),
      z.maxLength(MAX_AI_CHUNKS),
      z.refine(hasUniqueChunkNumbers, uniqueChunkNumbers),
    ),
  sentenceNote: z.array(boundedString(MAX_TEXT_LENGTH)).check(z.maxLength(MAX_AI_SENTENCE_NOTES)),
  createdAt: validDateString,
  source: z.literal('ai'),
})
