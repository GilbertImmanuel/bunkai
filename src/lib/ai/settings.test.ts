import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AI_SETTINGS_KEY,
  AI_SETTINGS_SCHEMA,
  defaultAiSettings,
  isProviderConfigured,
  readAiSettings,
  writeAiSettings,
} from './settings'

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

beforeEach(() => {
  vi.stubGlobal('localStorage', new MemoryStorage())
})

describe('AI settings', () => {
  it('defaults to OpenRouter with no keys', () => {
    expect(readAiSettings()).toEqual(defaultAiSettings())
  })

  it('round-trips provider, models, proxies, and per-provider keys', () => {
    const settings = {
      ...defaultAiSettings(),
      provider: 'opencode' as const,
      keys: { openrouter: 'sk-or-test', opencode: 'opencode-test' },
      models: { opencode: 'deepseek-v4.1-flash' },
      proxies: { opencode: 'http://127.0.0.1:8787/v1/chat/completions' },
    }

    writeAiSettings(settings)
    expect(readAiSettings()).toEqual(settings)
  })

  it('reports a failed storage write', () => {
    const storage = new MemoryStorage()
    storage.setItem = () => {
      throw new Error('quota exceeded')
    }
    vi.stubGlobal('localStorage', storage)

    expect(writeAiSettings(defaultAiSettings())).toBe(false)
  })

  it('validates settings and resolves OpenCode readiness by proxy and page origin', () => {
    localStorage.setItem(
      AI_SETTINGS_KEY,
      JSON.stringify({
        provider: 'not-a-provider',
        keys: { opencode: 'opencode-test', unknown: 'ignored' },
        models: { opencode: 'custom-model' },
        proxies: {},
      }),
    )

    const settings = readAiSettings()
    expect(settings.provider).toBe('openrouter')
    expect(settings.opencodePlan).toBe('go')
    expect(settings.keys).toEqual({ opencode: 'opencode-test', unknown: 'ignored' })
    expect(settings.models).toEqual({ opencode: 'custom-model' })
    expect(isProviderConfigured(settings, 'opencode')).toBe(false)

    vi.stubGlobal('window', { location: { origin: 'http://localhost:4173' } })
    expect(isProviderConfigured(settings, 'opencode')).toBe(true)
    vi.stubGlobal('window', { location: { origin: 'http://[::1]:4173' } })
    expect(isProviderConfigured(settings, 'opencode')).toBe(true)
    vi.stubGlobal('window', { location: { origin: 'https://static.example' } })
    expect(isProviderConfigured(settings, 'opencode')).toBe(false)
    vi.unstubAllGlobals()

    expect(
      isProviderConfigured(
        { ...settings, proxies: { opencode: 'http://127.0.0.1:8787/go/v1' } },
        'opencode',
      ),
    ).toBe(true)
  })

  it('keeps a valid OpenCode plan and infers or falls back from an invalid one', () => {
    localStorage.setItem(
      AI_SETTINGS_KEY,
      JSON.stringify({ ...defaultAiSettings(), opencodePlan: 'zen' }),
    )
    expect(readAiSettings().opencodePlan).toBe('zen')

    localStorage.setItem(
      AI_SETTINGS_KEY,
      JSON.stringify({
        provider: 'opencode',
        keys: { opencode: 'opencode-test' },
        models: {},
        proxies: { opencode: 'http://127.0.0.1:8787/zen/v1/chat/completions' },
      }),
    )
    expect(readAiSettings().opencodePlan).toBe('zen')

    localStorage.setItem(
      AI_SETTINGS_KEY,
      JSON.stringify({ ...defaultAiSettings(), opencodePlan: 'enterprise' }),
    )
    expect(readAiSettings().opencodePlan).toBe('go')

    localStorage.setItem(
      AI_SETTINGS_KEY,
      JSON.stringify({
        provider: 'opencode',
        opencodePlan: 'enterprise',
        keys: { opencode: 'opencode-test' },
        models: {},
        proxies: { opencode: 'http://127.0.0.1:8787/zen/v1' },
      }),
    )
    expect(readAiSettings().opencodePlan).toBe('zen')
  })

  it('falls back when localStorage access itself throws', () => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('denied', 'SecurityError')
      },
    })
    try {
      expect(readAiSettings()).toEqual(defaultAiSettings())
      expect(writeAiSettings(defaultAiSettings())).toBe(false)
    } finally {
      if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
      else Reflect.deleteProperty(globalThis, 'localStorage')
    }
  })

  it('migrates an unversioned v0.1.0 record and keeps retired provider ids', () => {
    localStorage.setItem(
      AI_SETTINGS_KEY,
      JSON.stringify({
        provider: 'opencode',
        keys: { opencode: 'opencode-test', retired: 'retired-key' },
        models: { retired: 'old-model' },
        proxies: { opencode: 'http://127.0.0.1:8787/v1/chat/completions' },
      }),
    )

    const settings = readAiSettings()

    expect(settings.schema).toBe(AI_SETTINGS_SCHEMA)
    expect(settings.keys.retired).toBe('retired-key')
    expect(settings.models.retired).toBe('old-model')
  })

  it('writes the schema version', () => {
    writeAiSettings({ ...defaultAiSettings(), keys: { openrouter: 'sk-test' } })

    const stored = JSON.parse(localStorage.getItem(AI_SETTINGS_KEY) ?? '{}') as {
      schema?: number
    }
    expect(stored.schema).toBe(AI_SETTINGS_SCHEMA)
  })
})
