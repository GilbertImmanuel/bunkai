import 'fake-indexeddb/auto'
import { clear } from 'idb-keyval'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sampleSession } from '../data/sample'
import {
  STORAGE_KEYS,
  prunePinnedIds,
  readFurigana,
  readLastSessionId,
  readLayout,
  readPinnedIds,
  readSessions,
  readTheme,
  readTranslationMode,
  writeFurigana,
  writeLastSessionId,
  writeLayout,
  writePinnedIds,
  writeSessionQuarantine,
  writeSessions,
  writeTheme,
  writeTranslationMode,
} from './persistence'

class MemoryStorage {
  private values = new Map<string, string>()

  get length(): number {
    return this.values.size
  }

  clear(): void {
    this.values.clear()
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null
  }

  key(index: number): string | null {
    return [...this.values.keys()][index] ?? null
  }

  removeItem(key: string): void {
    this.values.delete(key)
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value)
  }
}

beforeEach(async () => {
  vi.stubGlobal('localStorage', new MemoryStorage())
  await clear()
})

describe('preference persistence', () => {
  it('falls back when localStorage access itself throws', () => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('denied', 'SecurityError')
      },
    })
    try {
      expect(readTheme()).toBeNull()
      expect(readLayout()).toBeNull()
      expect(readTranslationMode()).toBeNull()
      expect(readFurigana()).toBeNull()
      expect(readPinnedIds()).toEqual([])
      expect(readLastSessionId()).toBeNull()
      expect(writeSessionQuarantine([{ bad: true }])).toBe(false)
      expect(() => {
        writeTheme('dark')
        writeFurigana({ name: true, word: false })
        writeLayout({ history: 'collapsed', note: 'open' })
        writeTranslationMode('raw')
        writePinnedIds([])
        writeLastSessionId('sample')
      }).not.toThrow()
    } finally {
      if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
      else Reflect.deleteProperty(globalThis, 'localStorage')
    }
  })

  it('round-trips theme, translation, furigana, layout, and last session', () => {
    expect(readTheme()).toBeNull()
    writeTheme('dark')
    expect(readTheme()).toBe('dark')

    expect(readTranslationMode()).toBeNull()
    writeTranslationMode('raw')
    expect(readTranslationMode()).toBe('raw')

    expect(readFurigana()).toBeNull()
    writeFurigana({ name: true, word: false })
    expect(readFurigana()).toEqual({ name: true, word: false })

    expect(readLayout()).toBeNull()
    writeLayout({ history: 'collapsed', note: 'open' })
    expect(readLayout()).toEqual({ history: 'collapsed', note: 'open' })

    expect(readLastSessionId()).toBeNull()
    writeLastSessionId('sample')
    expect(readLastSessionId()).toBe('sample')
  })

  it('ignores malformed layout preferences', () => {
    localStorage.setItem(STORAGE_KEYS.layout, '{not-json')
    expect(readLayout()).toBeNull()

    localStorage.setItem(STORAGE_KEYS.layout, JSON.stringify({ history: 'nope', note: 'open' }))
    expect(readLayout()).toBeNull()
  })

  it('ignores an unknown furigana mode', () => {
    localStorage.setItem(STORAGE_KEYS.furigana, 'sometimes')
    expect(readFurigana()).toBeNull()
  })

  it('migrates the old four-mode furigana setting', () => {
    localStorage.setItem(STORAGE_KEYS.furigana, 'none')
    expect(readFurigana()).toEqual({ name: false, word: false })

    localStorage.setItem(STORAGE_KEYS.furigana, 'name')
    expect(readFurigana()).toEqual({ name: true, word: false })

    localStorage.setItem(STORAGE_KEYS.furigana, 'word')
    expect(readFurigana()).toEqual({ name: false, word: true })

    localStorage.setItem(STORAGE_KEYS.furigana, 'all')
    expect(readFurigana()).toEqual({ name: true, word: true })
  })
})

describe('pinned sessions', () => {
  it('round-trips, dedupes and drops malformed pins', () => {
    expect(readPinnedIds()).toEqual([])

    writePinnedIds(['s-a', 's-b', 's-a'])
    expect(readPinnedIds()).toEqual(['s-a', 's-b'])

    localStorage.setItem(STORAGE_KEYS.pins, JSON.stringify(['s-a', 3, '', 's-a', 's-b']))
    expect(readPinnedIds()).toEqual(['s-a', 's-b'])

    localStorage.setItem(STORAGE_KEYS.pins, JSON.stringify('s-a'))
    expect(readPinnedIds()).toEqual([])

    localStorage.setItem(STORAGE_KEYS.pins, '{not-json')
    expect(readPinnedIds()).toEqual([])
  })

  it('prunes to live sessions and keeps pin order', () => {
    expect(prunePinnedIds(['s-b', 'gone', 's-a', 's-b'], ['s-a', 's-b'])).toEqual(['s-b', 's-a'])
    expect(prunePinnedIds(['gone'], ['s-a'])).toEqual([])
    expect(prunePinnedIds([], ['s-a'])).toEqual([])
  })
})

describe('session quarantine', () => {
  it('stores rejected records and ignores an empty list', () => {
    expect(writeSessionQuarantine([])).toBe(false)
    expect(writeSessionQuarantine([{ id: 'broken' }])).toBe(true)

    const raw = localStorage.getItem(STORAGE_KEYS.sessionsQuarantine)
    expect(raw).toBeTruthy()
    expect((JSON.parse(raw ?? '{}') as { values: unknown[] }).values).toEqual([{ id: 'broken' }])
  })
})

describe('session persistence', () => {
  it('round-trips sessions through IndexedDB', async () => {
    expect(await readSessions()).toBeUndefined()

    await writeSessions([sampleSession])
    const stored = await readSessions()

    expect(stored).toHaveLength(1)
    expect(stored?.[0].id).toBe('sample')
    expect(stored?.[0].chunks).toHaveLength(6)
  })
})
