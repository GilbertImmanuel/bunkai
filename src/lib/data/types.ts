import type { z } from 'zod'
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

export type ConstructionStep = z.infer<typeof ConstructionStepSchema>

export type Example = z.infer<typeof ExampleSchema>

export type FuriganaSegment = z.infer<typeof FuriganaSegmentSchema>

export type Chunk = z.infer<typeof StoredChunkSchema>

export type ReferenceSource = 'Cure Dolly' | 'Tae Kim'

export interface GrammarReference {
  source: ReferenceSource
  label: string
  detail: string
  url?: string
}

export type TranslationPart = z.infer<typeof TranslationPartSchema>

export type Session = z.infer<typeof StoredSession>

export interface HistoryItem {
  id: string
  preview: string
  time: string
  count: number
  colors: ChunkColor[]
  sessionId: string
}
