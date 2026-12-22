import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AI_SETTINGS_KEY } from '../ai/settings'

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

async function loadStore() {
  vi.resetModules()
  return import('./ai.svelte')
}

beforeEach(() => {
  vi.stubGlobal('$state', <T>(value: T): T => value)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('AI settings store', () => {
  it('saves OpenCode plan and blank built-in proxy', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('localStorage', storage)
    const store = await loadStore()

    const result = store.saveAiPreferences({
      provider: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'oc-test-key',
      proxy: '',
      opencodePlan: 'zen',
    })

    expect(result).toEqual({ persisted: true, error: null })
    expect(store.aiState.settings).toMatchObject({
      provider: 'opencode',
      opencodePlan: 'zen',
      keys: { opencode: 'oc-test-key' },
    })
    expect(store.aiState.settings.proxies.opencode).toBeUndefined()
    expect(JSON.parse(storage.getItem('bunkai.ai') ?? '{}')).toMatchObject({
      provider: 'opencode',
      opencodePlan: 'zen',
    })
  })

  it('clears a saved proxy when OpenCode is saved with a blank proxy', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('localStorage', storage)
    const store = await loadStore()

    expect(
      store.saveAiPreferences({
        provider: 'opencode',
        model: 'deepseek-v4.1-flash',
        key: 'oc-test-key',
        proxy: 'http://127.0.0.1:8787/go/v1',
        opencodePlan: 'go',
      }).persisted,
    ).toBe(true)
    expect(store.aiState.settings.proxies.opencode).toBe(
      'http://127.0.0.1:8787/go/v1/chat/completions',
    )

    const result = store.saveAiPreferences({
      provider: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: '',
      proxy: '',
      opencodePlan: 'go',
    })

    expect(result.persisted).toBe(true)
    expect(store.aiState.settings.proxies.opencode).toBeUndefined()
    const saved = JSON.parse(storage.getItem(AI_SETTINGS_KEY) ?? '{}') as {
      proxies?: Record<string, string>
    }
    expect(saved.proxies?.opencode).toBeUndefined()
  })

  it('rejects invalid custom proxies without changing storage', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('localStorage', storage)
    const store = await loadStore()

    for (const proxy of [
      'https://legacy.example/v1',
      'http://[::1]:8787/go/v1',
      '127.0.0.1:8787/go/v1',
      'http://127.0.0.1:8787/go/v1?x=1',
    ]) {
      const result = store.saveAiPreferences({
        provider: 'opencode',
        model: 'deepseek-v4.1-flash',
        key: 'oc-test-key',
        proxy,
        opencodePlan: 'go',
      })

      expect(result.persisted).toBe(false)
      expect(result.error).toBeTruthy()
      expect(store.aiState.settings.provider).toBe('openrouter')
      expect(storage.getItem(AI_SETTINGS_KEY)).toBeNull()
    }
  })

  it('preserves settings written by another tab when saving', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('localStorage', storage)
    const store = await loadStore()
    store.saveAiPreferences({
      provider: 'openrouter',
      model: 'openrouter/auto',
      key: 'sk-or-old',
      proxy: '',
    })
    const external = {
      ...JSON.parse(storage.getItem(AI_SETTINGS_KEY) ?? '{}'),
      opencodePlan: 'zen',
      keys: { openrouter: 'sk-or-old', opencode: 'external-opencode-key' },
    }
    storage.setItem(AI_SETTINGS_KEY, JSON.stringify(external))

    const result = store.saveAiPreferences({
      provider: 'openrouter',
      model: 'openrouter/auto',
      key: 'sk-or-new',
      proxy: '',
    })

    expect(result.persisted).toBe(true)
    const saved = JSON.parse(storage.getItem(AI_SETTINGS_KEY) ?? '{}')
    expect(saved.opencodePlan).toBe('zen')
    expect(saved.keys.opencode).toBe('external-opencode-key')
    expect(saved.keys.openrouter).toBe('sk-or-new')
    expect(store.aiState.settings.keys.opencode).toBe('external-opencode-key')
  })

  it('reloads settings on storage events for bunkai.ai and clear events only', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('localStorage', storage)
    let handler: ((event: StorageEvent) => void) | undefined
    vi.stubGlobal('window', {
      location: { origin: 'http://localhost:4173' },
      addEventListener: (type: string, listener: (event: StorageEvent) => void) => {
        if (type === 'storage') handler = listener
      },
    })
    const store = await loadStore()
    expect(handler).toBeTypeOf('function')

    const writeProvider = (provider: string) => {
      storage.setItem(AI_SETTINGS_KEY, JSON.stringify({ ...store.aiState.settings, provider }))
    }

    writeProvider('opencode')
    handler!({ key: 'other-key' } as StorageEvent)
    expect(store.aiState.settings.provider).toBe('openrouter')

    handler!({ key: AI_SETTINGS_KEY } as StorageEvent)
    expect(store.aiState.settings.provider).toBe('opencode')

    writeProvider('claude')
    handler!({ key: null } as StorageEvent)
    expect(store.aiState.settings.provider).toBe('claude')
  })

  it('accepts a valid loopback custom proxy on a static origin and requires a key for proxyRequired', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('localStorage', storage)
    vi.stubGlobal('window', { location: { origin: 'https://static.example' } })
    const store = await loadStore()

    store.saveAiPreferences({
      provider: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: '',
      proxy: 'http://127.0.0.1:8787/go/v1',
      opencodePlan: 'go',
    })
    expect(store.providerReady('opencode')).toBe(false)
    expect(store.activeAiProxyRequired()).toBe(false)

    store.saveAiPreferences({
      provider: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'oc-test-key',
      proxy: 'http://127.0.0.1:8787/go/v1',
      opencodePlan: 'go',
    })
    expect(store.providerReady('opencode')).toBe(true)
    expect(store.activeAiReady()).toBe(true)
    expect(store.activeAiProxyRequired()).toBe(false)

    store.removeStoredKey('opencode')
    expect(store.providerReady('opencode')).toBe(false)
    expect(store.activeAiProxyRequired()).toBe(false)
  })

  it('reports readiness from the page origin and validates custom proxies', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('localStorage', storage)
    vi.stubGlobal('window', { location: { origin: 'https://static.example' } })
    const store = await loadStore()
    store.saveAiPreferences({
      provider: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'oc-test-key',
      proxy: '',
      opencodePlan: 'go',
    })
    expect(store.providerReady('opencode')).toBe(false)
    expect(store.activeAiReady()).toBe(false)
    expect(store.activeAiProxyRequired()).toBe(true)

    vi.stubGlobal('window', { location: { origin: 'http://localhost:4173' } })
    expect(store.providerReady('opencode')).toBe(true)
    expect(store.activeAiReady()).toBe(true)
    expect(store.activeAiProxyRequired()).toBe(false)

    store.aiState.settings.proxies.opencode = 'https://legacy.example/v1'
    expect(store.providerReady('opencode')).toBe(false)
  })

  it('does not switch the saved OpenCode plan when another provider is saved', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('localStorage', storage)
    const store = await loadStore()
    store.saveAiPreferences({
      provider: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'oc-test-key',
      proxy: '',
      opencodePlan: 'go',
    })

    const result = store.saveAiPreferences({
      provider: 'openrouter',
      model: 'openrouter/auto',
      key: 'sk-or-test',
      proxy: '',
      opencodePlan: 'zen',
    })

    expect(result.persisted).toBe(true)
    expect(store.aiState.settings.provider).toBe('openrouter')
    expect(store.aiState.settings.opencodePlan).toBe('go')
  })

  it('aligns a custom bridge lane URL with the chosen plan when saving', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('localStorage', storage)
    const store = await loadStore()

    const result = store.saveAiPreferences({
      provider: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'oc-test-key',
      proxy: 'http://127.0.0.1:8787/go/v1',
      opencodePlan: 'zen',
    })

    expect(result.persisted).toBe(true)
    expect(store.aiState.settings.proxies.opencode).toBe(
      'http://127.0.0.1:8787/zen/v1/chat/completions',
    )
  })

  it('does not mutate in-memory settings when a write fails', async () => {
    const storage = new MemoryStorage()
    storage.setItem = () => {
      throw new Error('quota exceeded')
    }
    vi.stubGlobal('localStorage', storage)
    const store = await loadStore()
    const before = structuredClone(store.aiState.settings)

    const result = store.saveAiPreferences({
      provider: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'oc-test-key',
      proxy: '',
      opencodePlan: 'zen',
    })

    expect(result.persisted).toBe(false)
    expect(store.aiState.settings).toEqual(before)
  })

  it('rolls back storage when the post-write verification read is stale', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('localStorage', storage)
    const store = await loadStore()
    const originalGetItem = storage.getItem.bind(storage)
    const originalSetItem = storage.setItem.bind(storage)
    let staleNextGet = false
    let previousRaw: string | null = null
    storage.setItem = (key: string, value: string) => {
      if (key === AI_SETTINGS_KEY) {
        previousRaw = originalGetItem(key)
        staleNextGet = true
      }
      originalSetItem(key, value)
    }
    storage.getItem = (key: string) => {
      if (key === AI_SETTINGS_KEY && staleNextGet) {
        staleNextGet = false
        return previousRaw
      }
      return originalGetItem(key)
    }

    const result = store.saveAiPreferences({
      provider: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'oc-test-key',
      proxy: '',
      opencodePlan: 'zen',
    })

    expect(result.persisted).toBe(false)
    expect(store.aiState.settings.provider).toBe('openrouter')
    expect(originalGetItem(AI_SETTINGS_KEY)).toBeNull()
  })

  it('rolls back storage when saved data is silently dropped or stale', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('localStorage', storage)
    const store = await loadStore()
    expect(
      store.saveAiPreferences({
        provider: 'openrouter',
        model: 'openrouter/auto',
        key: 'sk-or-old',
        proxy: '',
      }).persisted,
    ).toBe(true)
    const before = structuredClone(store.aiState.settings)
    const rawBefore = storage.getItem(AI_SETTINGS_KEY)
    storage.setItem = () => {}

    const result = store.saveAiPreferences({
      provider: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'oc-new',
      proxy: '',
      opencodePlan: 'zen',
    })

    expect(result.persisted).toBe(false)
    expect(store.aiState.settings).toEqual(before)
    expect(storage.getItem(AI_SETTINGS_KEY)).toBe(rawBefore)
  })

  it('does not remove a key from memory when storage silently ignores the removal', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('localStorage', storage)
    const store = await loadStore()
    store.saveAiPreferences({
      provider: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'oc-test-key',
      proxy: '',
      opencodePlan: 'go',
    })
    const rawBefore = storage.getItem(AI_SETTINGS_KEY)
    storage.setItem = () => {}

    const result = store.removeStoredKey('opencode')

    expect(result.persisted).toBe(false)
    expect(store.aiState.settings.keys.opencode).toBe('oc-test-key')
    expect(storage.getItem(AI_SETTINGS_KEY)).toBe(rawBefore)
  })

  it('restores the previous raw settings when a write corrupts stored data', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('localStorage', storage)
    const store = await loadStore()
    store.saveAiPreferences({
      provider: 'openrouter',
      model: 'openrouter/auto',
      key: 'sk-or-old',
      proxy: '',
    })
    const rawBefore = storage.getItem(AI_SETTINGS_KEY)
    const originalSetItem = storage.setItem.bind(storage)
    let firstWrite = true
    storage.setItem = (key: string, value: string) => {
      if (key === AI_SETTINGS_KEY && firstWrite) {
        firstWrite = false
        originalSetItem(key, '{"broken":')
        return
      }
      originalSetItem(key, value)
    }

    const result = store.saveAiPreferences({
      provider: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'oc-new',
      proxy: '',
      opencodePlan: 'zen',
    })

    expect(result.persisted).toBe(false)
    expect(store.aiState.settings.provider).toBe('openrouter')
    expect(originalSetItem).toBeDefined()
    expect(storage.getItem(AI_SETTINGS_KEY)).toBe(rawBefore)
  })

  it('restores the previous raw settings when removing a key corrupts stored data', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('localStorage', storage)
    const store = await loadStore()
    store.saveAiPreferences({
      provider: 'openrouter',
      model: 'openrouter/auto',
      key: 'sk-or-old',
      proxy: '',
    })
    const rawBefore = storage.getItem(AI_SETTINGS_KEY)
    const originalSetItem = storage.setItem.bind(storage)
    let firstWrite = true
    storage.setItem = (key: string, value: string) => {
      if (key === AI_SETTINGS_KEY && firstWrite) {
        firstWrite = false
        originalSetItem(key, '{"broken":')
        return
      }
      originalSetItem(key, value)
    }

    const result = store.removeStoredKey('openrouter')

    expect(result.persisted).toBe(false)
    expect(store.aiState.settings.keys.openrouter).toBe('sk-or-old')
    expect(storage.getItem(AI_SETTINGS_KEY)).toBe(rawBefore)
  })

  it('does not remove a key from memory when a storage write fails', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('localStorage', storage)
    const store = await loadStore()
    store.saveAiPreferences({
      provider: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'oc-test-key',
      proxy: '',
      opencodePlan: 'go',
    })
    storage.setItem = () => {
      throw new Error('quota exceeded')
    }

    const result = store.removeStoredKey('opencode')

    expect(result.persisted).toBe(false)
    expect(store.aiState.settings.keys.opencode).toBe('oc-test-key')
  })

  it('tests the blank built-in route instead of the old saved proxy', async () => {
    const storage = new MemoryStorage()
    vi.stubGlobal('localStorage', storage)
    vi.stubGlobal('window', {
      location: { origin: 'http://localhost:4173' },
    })
    const fetchMock = vi.fn<typeof fetch>(
      async () =>
        new Response('{}', {
          status: 200,
          headers: { 'content-type': 'application/json', 'x-bunkai-bridge': '1' },
        }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const store = await loadStore()
    store.saveAiPreferences({
      provider: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: 'oc-test-key',
      proxy: 'http://127.0.0.1:8787/go/v1',
      opencodePlan: 'go',
    })

    await store.testAiConnection({
      provider: 'opencode',
      model: 'deepseek-v4.1-flash',
      key: '',
      proxy: '',
      opencodePlan: 'go',
    })

    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:4173/opencode/go/v1/chat/completions')
  })
})
