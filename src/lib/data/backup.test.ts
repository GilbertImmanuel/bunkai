import { describe, expect, it } from 'vitest'
import type { Session } from './types'
import { sampleSession } from './sample'
import { sampleSessions } from './sessions'
import {
  BACKUP_APP,
  BACKUP_VERSION,
  BackupError,
  backupFilename,
  createBackup,
  mergeSessions,
  parseBackup,
  replaceSessions,
  serializeBackup,
} from './backup'

const now = new Date('2026-11-23T10:00:00.000Z')

describe('backup creation', () => {
  it('creates a versioned file with sessions only', () => {
    const file = createBackup(sampleSessions, now)

    expect(file.version).toBe(BACKUP_VERSION)
    expect(file.app).toBe(BACKUP_APP)
    expect(file.exportedAt).toBe(now.toISOString())
    expect(file.sessions).toHaveLength(3)
    expect(file.sessions[0].sentence).toBe(sampleSession.sentence)
  })

  it('does not copy unrelated session properties', () => {
    const sessionWithExtra = {
      ...sampleSession,
      apiKey: 'sk-should-not-export',
      preferences: { theme: 'dark' },
    } as unknown as Session

    const serialized = serializeBackup(createBackup([sessionWithExtra], now))

    expect(serialized).not.toContain('sk-should-not-export')
    expect(serialized).not.toContain('preferences')
  })

  it('builds a dated filename', () => {
    expect(backupFilename(now)).toBe('bunkai-sessions-2026-11-23.json')
  })
})

describe('backup parsing', () => {
  it('round-trips a created backup', () => {
    const original = createBackup(sampleSessions, now)
    const parsed = parseBackup(serializeBackup(original))

    expect(parsed).toEqual(original)
  })

  it('rejects invalid JSON', () => {
    expect(() => parseBackup('{')).toThrowError(BackupError)
  })

  it('rejects a version above the supported maximum', () => {
    const file = { ...createBackup([sampleSession], now), version: 3 }

    expect(() => parseBackup(JSON.stringify(file))).toThrowError(/unsupported version/)
  })

  it('rejects a version below the minimum', () => {
    const file = { ...createBackup([sampleSession], now), version: 0 }

    expect(() => parseBackup(JSON.stringify(file))).toThrowError(/unsupported version/)
  })

  it('imports a version 2 backup', () => {
    const file = { ...createBackup([sampleSession], now), version: 2 }

    const parsed = parseBackup(JSON.stringify(file))

    expect(parsed.version).toBe(BACKUP_VERSION)
    expect(parsed.sessions).toHaveLength(1)
  })

  it('rejects a different app', () => {
    const file = { ...createBackup([sampleSession], now), app: 'other' }

    expect(() => parseBackup(JSON.stringify(file))).toThrowError(/not a Bunkai backup/)
  })

  it('rejects an empty backup', () => {
    const file = { ...createBackup([], now), sessions: [] }

    expect(() => parseBackup(JSON.stringify(file))).toThrowError(/no sessions/)
  })

  it('rejects an incomplete session', () => {
    const file = createBackup([sampleSession], now)
    const broken = JSON.parse(JSON.stringify(file)) as {
      sessions: Array<{ chunks: Array<{ jp: unknown }> }>
    }
    broken.sessions[0].chunks[0].jp = 42

    expect(() => parseBackup(JSON.stringify(broken))).toThrowError(/invalid/)
  })

  it('rejects malformed optional enrichment fields', () => {
    const file = createBackup([sampleSession], now)
    const broken = JSON.parse(JSON.stringify(file)) as {
      sessions: Array<{ chunks: Array<{ furigana: unknown }> }>
    }
    broken.sessions[0].chunks[1].furigana = 'not-a-list'

    expect(() => parseBackup(JSON.stringify(broken))).toThrowError(/invalid/)
  })

  it('rejects duplicate chunk numbers', () => {
    const file = createBackup([sampleSession], now)
    const broken = JSON.parse(JSON.stringify(file)) as {
      sessions: Array<{ chunks: Array<{ n: number }> }>
    }
    broken.sessions[0].chunks[1].n = broken.sessions[0].chunks[0].n

    expect(() => parseBackup(JSON.stringify(broken))).toThrowError(/invalid/)
  })

  it('rejects an unsafe example URL', () => {
    const file = createBackup([sampleSession], now)
    const broken = JSON.parse(JSON.stringify(file)) as {
      sessions: Array<{ chunks: Array<{ examples: Array<{ url?: string }> }> }>
    }
    broken.sessions[0].chunks[0].examples[0].url = 'javascript:alert(1)'

    expect(() => parseBackup(JSON.stringify(broken))).toThrowError(/invalid/)
  })

  it('rejects an oversized chunk list', () => {
    const file = createBackup([sampleSession], now)
    const broken = JSON.parse(JSON.stringify(file)) as {
      sessions: Array<{ chunks: Array<{ n: number }> }>
    }
    broken.sessions[0].chunks = Array.from({ length: 201 }, (_, index) => ({
      ...broken.sessions[0].chunks[index % broken.sessions[0].chunks.length],
      n: index + 1,
    }))

    expect(() => parseBackup(JSON.stringify(broken))).toThrowError(/invalid/)
  })
})

describe('backup merge and replace', () => {
  it('merges new sessions and skips existing ids', () => {
    const duplicate = { ...sampleSession, id: 'sample' }
    const added = {
      ...sampleSession,
      id: 'imported',
      sentence: 'インポートした文です。',
    }

    const result = mergeSessions([sampleSession], [duplicate, added])

    expect(result.added).toBe(1)
    expect(result.skipped).toBe(1)
    expect(result.sessions.map((session) => session.id)).toEqual(['sample', 'imported'])
  })

  it('replaces the history and deduplicates the imported file', () => {
    const duplicate = { ...sampleSession, id: 'sample' }
    const added = {
      ...sampleSession,
      id: 'imported',
      sentence: 'インポートした文です。',
    }

    const result = replaceSessions([duplicate, added, { ...added }])

    expect(result.imported).toBe(2)
    expect(result.skipped).toBe(1)
    expect(result.sessions.map((session) => session.id)).toEqual(['sample', 'imported'])
  })
})
