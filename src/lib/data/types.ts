import type { z } from 'zod/mini'
import type {
  ChunkColorSchema,
  ConstructionStepSchema,
  ExampleSchema,
  FuriganaKindSchema,
  FuriganaSegmentSchema,
  StoredChunkSchema,
  StoredSession,
  TranslationPartSchema,
} from './schema'

// Loose object schemas preserve unknown fields at runtime; strip their index
// signature from the domain types so typos still fail type checking.
type KnownShape<T> = T extends readonly (infer U)[]
  ? KnownShape<U>[]
  : T extends object
    ? { [K in keyof T as K extends string ? (string extends K ? never : K) : K]: KnownShape<T[K]> }
    : T

export type ChunkColor = z.infer<typeof ChunkColorSchema>

export type TranslationMode = 'natural' | 'raw'

export type FuriganaKind = z.infer<typeof FuriganaKindSchema>

export interface FuriganaSettings {
  name: boolean
  word: boolean
}

export type Theme = 'light' | 'dark'

export type View = 'home' | 'workspace'

export type PanelState = 'open' | 'collapsed'

export type ConstructionStep = KnownShape<z.infer<typeof ConstructionStepSchema>>

export type Example = KnownShape<z.infer<typeof ExampleSchema>>

export type FuriganaSegment = KnownShape<z.infer<typeof FuriganaSegmentSchema>>

export type Chunk = KnownShape<z.infer<typeof StoredChunkSchema>>

export type ReferenceSource = 'Cure Dolly' | 'Tae Kim'

export interface GrammarReference {
  source: ReferenceSource
  label: string
  detail: string
  url?: string
}

export type TranslationPart = KnownShape<z.infer<typeof TranslationPartSchema>>

export type Session = KnownShape<z.infer<typeof StoredSession>>

export interface HistoryItem {
  id: string
  preview: string
  time: string
  count: number
  colors: ChunkColor[]
  sessionId: string
}
