import { z } from 'zod'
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

const boundedString = (max: number) => z.string().max(max)

const nonEmptyBoundedString = (max: number) =>
  boundedString(max).refine((value) => value.trim().length > 0, {
    message: 'Must not be empty.',
  })

const validDateString = z
  .string()
  .max(100)
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: 'Must be a valid date.',
  })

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
  reading: boundedString(MAX_SHORT_TEXT_LENGTH).optional(),
  kind: FuriganaKindSchema.optional(),
})

export const TranslationPartSchema = z.looseObject({
  text: boundedString(MAX_TEXT_LENGTH),
  chunk: z.number().int().min(0).optional(),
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
  source: z.enum(['ai', 'tatoeba']).optional(),
  id: z.number().int().positive().optional(),
  url: boundedString(MAX_URL_LENGTH).optional(),
  author: boundedString(MAX_CREDIT_LENGTH).optional(),
  license: boundedString(MAX_CREDIT_LENGTH).optional(),
  audioUrl: boundedString(MAX_URL_LENGTH).optional(),
  audioAuthor: boundedString(MAX_CREDIT_LENGTH).optional(),
  audioLicense: boundedString(MAX_CREDIT_LENGTH).optional(),
})

function exampleListSchema(max: number) {
  return z
    .array(ExampleSchema)
    .max(max)
    .superRefine((examples, ctx) => {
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
    })
}

const positiveInteger = z.number().int().positive()

const kanaPattern = boundedString(MAX_SHORT_TEXT_LENGTH).refine(
  (value) => value === '' || isKanaText(value),
  { message: 'Kana must contain only kana.' },
)

export const StoredChunkSchema = z.looseObject({
  n: positiveInteger,
  jp: boundedString(MAX_LONG_TEXT_LENGTH),
  kana: boundedString(MAX_TEXT_LENGTH),
  gloss: boundedString(MAX_TEXT_LENGTH),
  role: boundedString(MAX_SHORT_TEXT_LENGTH),
  color: ChunkColorSchema,
  note: boundedString(MAX_TEXT_LENGTH),
  construction: z.array(ConstructionStepSchema).max(MAX_CONSTRUCTION_STEPS),
  examples: exampleListSchema(MAX_EXAMPLES_PER_CHUNK),
  furigana: z.array(FuriganaSegmentSchema).max(MAX_FURIGANA_SEGMENTS).optional(),
  lookup: boundedString(MAX_LOOKUP_LENGTH).optional(),
})

export const AiChunkSchema = z.object({
  n: positiveInteger,
  jp: nonEmptyBoundedString(MAX_TEXT_LENGTH),
  kana: kanaPattern,
  gloss: boundedString(MAX_SHORT_TEXT_LENGTH),
  role: nonEmptyBoundedString(MAX_SHORT_TEXT_LENGTH),
  color: ChunkColorSchema,
  note: boundedString(MAX_TEXT_LENGTH),
  construction: z.array(ConstructionStepSchema).max(MAX_AI_CONSTRUCTION_STEPS),
  examples: exampleListSchema(MAX_AI_EXAMPLES),
  furigana: z.array(FuriganaSegmentSchema).max(MAX_AI_FURIGANA_SEGMENTS).optional(),
  lookup: boundedString(MAX_LOOKUP_LENGTH).optional(),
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
  naturalParts: z.array(TranslationPartSchema).max(MAX_NATURAL_PARTS).optional(),
  raw: boundedString(MAX_LONG_TEXT_LENGTH),
  chunks: z
    .array(StoredChunkSchema)
    .min(1)
    .max(MAX_CHUNKS_PER_SESSION)
    .refine(hasUniqueChunkNumbers, uniqueChunkNumbers),
  sentenceNote: z.array(boundedString(MAX_TEXT_LENGTH)).max(MAX_SENTENCE_NOTE_ENTRIES),
  createdAt: validDateString,
  source: z.enum(['sample', 'manual', 'ai']).optional(),
})

export const AiBreakdown = z.object({
  id: nonEmptyBoundedString(MAX_ID_LENGTH),
  sentence: nonEmptyBoundedString(MAX_LONG_TEXT_LENGTH),
  reading: boundedString(MAX_LONG_TEXT_LENGTH),
  natural: boundedString(MAX_LONG_TEXT_LENGTH),
  naturalParts: z.array(TranslationPartSchema).max(MAX_AI_NATURAL_PARTS).optional(),
  raw: boundedString(MAX_LONG_TEXT_LENGTH),
  chunks: z
    .array(AiChunkSchema)
    .min(1)
    .max(MAX_AI_CHUNKS)
    .refine(hasUniqueChunkNumbers, uniqueChunkNumbers),
  sentenceNote: z.array(boundedString(MAX_TEXT_LENGTH)).max(MAX_AI_SENTENCE_NOTES),
  createdAt: validDateString,
  source: z.literal('ai'),
})
