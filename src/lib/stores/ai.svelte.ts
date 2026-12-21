import type { Session } from '../data/types'
import {
  AiRequestError,
  aiErrorMessage,
  normalizeProxyEndpoint,
  requestBreakdown,
  requestSessionEnrichment,
  testProviderConnection,
} from '../ai/breakdown'
import { getAiProvider, isAiProviderId, type AiProvider, type AiProviderId } from '../ai/providers'
import { isOpenCodePlan, type OpenCodePlan } from '../ai/bridgeProtocol'
import {
  AI_SETTINGS_KEY,
  activeModelFor,
  browserStorage,
  hasKeyFor,
  isProviderConfigured,
  modelFor,
  proxyFor,
  readAiSettings,
  writeAiSettings,
  type AiSettings,
} from '../ai/settings'

export interface AiState {
  settings: AiSettings
  settingsOpen: boolean
}

export const aiState = $state<AiState>({
  settings: readAiSettings(),
  settingsOpen: false,
})

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', (event: StorageEvent) => {
    if (event.key === AI_SETTINGS_KEY || event.key === null) {
      aiState.settings = readAiSettings()
    }
  })
}

export function openAiSettings(): void {
  aiState.settingsOpen = true
}

export function closeAiSettings(): void {
  aiState.settingsOpen = false
}

export function toggleAiSettings(): void {
  aiState.settingsOpen = !aiState.settingsOpen
}

export function activeProvider(): AiProvider {
  return getAiProvider(aiState.settings.provider)
}

export function activeModel(): string {
  return activeModelFor(aiState.settings)
}

export function activeProxy(): string {
  return proxyFor(aiState.settings, aiState.settings.provider)
}

export function activeAiReady(): boolean {
  return providerReady(aiState.settings.provider)
}

export function activeAiProxyRequired(): boolean {
  const provider = activeProvider()
  return provider.requiresProxy && hasStoredKey(provider.id) && !activeAiReady()
}

export function activeOpenCodePlan(): OpenCodePlan {
  return aiState.settings.opencodePlan
}

export function hasStoredKey(providerId: AiProviderId): boolean {
  return hasKeyFor(aiState.settings, providerId)
}

export function storedModel(providerId: AiProviderId): string {
  return modelFor(aiState.settings, providerId)
}

export function storedProxy(providerId: AiProviderId): string {
  return proxyFor(aiState.settings, providerId)
}

export function providerReady(providerId: AiProviderId): boolean {
  if (!isProviderConfigured(aiState.settings, providerId)) return false
  const provider = getAiProvider(providerId)
  const proxy = proxyFor(aiState.settings, providerId)
  if (!provider.requiresProxy || !proxy) return true
  try {
    normalizeProxyEndpoint(proxy, aiState.settings.opencodePlan)
    return true
  } catch {
    return false
  }
}

export interface SettingsWriteResult {
  persisted: boolean
  error: string | null
}

function cloneSettings(settings: AiSettings): AiSettings {
  return {
    schema: settings.schema,
    provider: settings.provider,
    opencodePlan: settings.opencodePlan,
    keys: { ...settings.keys },
    models: { ...settings.models },
    proxies: { ...settings.proxies },
  }
}

function sameStringMap(a: Record<string, string>, b: Record<string, string>): boolean {
  const keys = Object.keys(a)
  if (keys.length !== Object.keys(b).length) return false
  return keys.every((key) => Object.prototype.hasOwnProperty.call(b, key) && a[key] === b[key])
}

function sameSettings(a: AiSettings, b: AiSettings): boolean {
  return (
    a.schema === b.schema &&
    a.provider === b.provider &&
    a.opencodePlan === b.opencodePlan &&
    sameStringMap(a.keys, b.keys) &&
    sameStringMap(a.models, b.models) &&
    sameStringMap(a.proxies, b.proxies)
  )
}

function rawSettingsValue(): string | null {
  try {
    return browserStorage()?.getItem(AI_SETTINGS_KEY) ?? null
  } catch {
    return null
  }
}

function restoreRawSettings(value: string | null): void {
  try {
    const storage = browserStorage()
    if (!storage) return
    if (value === null) storage.removeItem(AI_SETTINGS_KEY)
    else storage.setItem(AI_SETTINGS_KEY, value)
  } catch {
    // Best-effort rollback; the in-memory state stays untouched.
  }
}

export interface SaveAiPreferencesInput {
  provider: AiProviderId
  model: string
  key: string
  proxy: string
  opencodePlan?: OpenCodePlan
}

export function saveAiPreferences(input: SaveAiPreferencesInput): SettingsWriteResult {
  if (!isAiProviderId(input.provider)) {
    return { persisted: false, error: 'Choose a supported AI provider.' }
  }

  const provider = getAiProvider(input.provider)
  const key = input.key.trim()
  const candidate = cloneSettings(readAiSettings())
  const plan = isOpenCodePlan(input.opencodePlan) ? input.opencodePlan : candidate.opencodePlan

  let proxy = ''
  if (provider.requiresProxy) {
    proxy = input.proxy.trim()
    if (proxy) {
      try {
        proxy = normalizeProxyEndpoint(proxy, plan)
      } catch (error) {
        return { persisted: false, error: aiErrorMessage(error) }
      }
    }
  }

  candidate.provider = provider.id
  if (provider.id === 'opencode') candidate.opencodePlan = plan
  candidate.models[provider.id] = input.model.trim() || provider.defaultModel
  if (key) candidate.keys[provider.id] = key
  if (provider.requiresProxy) {
    if (proxy) candidate.proxies[provider.id] = proxy
    else delete candidate.proxies[provider.id]
  }

  const previousRaw = rawSettingsValue()
  if (!writeAiSettings(candidate)) {
    return {
      persisted: false,
      error: 'Settings could not be saved in this browser. Check site storage permissions.',
    }
  }

  const stored = readAiSettings()
  if (!sameSettings(stored, candidate)) {
    restoreRawSettings(previousRaw)
    if (key && stored.keys[provider.id] !== key) {
      return {
        persisted: false,
        error: 'The API key could not be saved in this browser. Check site storage permissions.',
      }
    }
    if (provider.requiresProxy && stored.proxies[provider.id] !== candidate.proxies[provider.id]) {
      return {
        persisted: false,
        error: 'The proxy endpoint could not be saved in this browser.',
      }
    }
    return {
      persisted: false,
      error: 'Settings could not be saved in this browser. Check site storage permissions.',
    }
  }

  aiState.settings = candidate
  return { persisted: true, error: null }
}

export function removeStoredKey(providerId: AiProviderId): SettingsWriteResult {
  const candidate = cloneSettings(readAiSettings())
  delete candidate.keys[providerId]
  const previousRaw = rawSettingsValue()

  if (!writeAiSettings(candidate)) {
    return {
      persisted: false,
      error: 'The key could not be removed from this browser. Check site storage permissions.',
    }
  }

  if (!sameSettings(readAiSettings(), candidate)) {
    restoreRawSettings(previousRaw)
    return {
      persisted: false,
      error: 'The key is still stored in this browser. Check site storage permissions.',
    }
  }

  aiState.settings = candidate
  return { persisted: true, error: null }
}

export async function generateWithAi(sentence: string): Promise<Session> {
  const provider = activeProvider()
  const key = aiState.settings.keys[provider.id]?.trim()
  if (!key) {
    throw new AiRequestError(
      'missing-key',
      'Add an API key in AI settings, or continue in sample mode.',
    )
  }

  const proxyUrl = activeProxy()
  return requestBreakdown({
    providerId: provider.id,
    model: activeModel(),
    key,
    proxyUrl,
    opencodePlan: activeOpenCodePlan(),
    sentence,
  })
}

export async function enrichSession(session: Session): Promise<Session> {
  const provider = activeProvider()
  const key = aiState.settings.keys[provider.id]?.trim()
  if (!key) {
    throw new AiRequestError(
      'missing-key',
      'Add an API key in AI settings to add colors and furigana.',
    )
  }

  const proxyUrl = activeProxy()
  const enrichment = await requestSessionEnrichment({
    providerId: provider.id,
    model: activeModel(),
    key,
    proxyUrl,
    opencodePlan: activeOpenCodePlan(),
    sentence: session.sentence,
    natural: session.natural,
    chunks: session.chunks,
  })

  return {
    ...session,
    ...(enrichment.naturalParts.length ? { naturalParts: enrichment.naturalParts } : {}),
    chunks: session.chunks.map((chunk) => {
      const furigana = enrichment.furigana.find((entry) => entry.n === chunk.n)?.furigana
      return furigana?.length ? { ...chunk, furigana } : chunk
    }),
  }
}

export interface TestAiConnectionInput {
  provider: AiProviderId
  model: string
  key: string
  proxy: string
  opencodePlan?: OpenCodePlan
}

export async function testAiConnection(input: TestAiConnectionInput): Promise<void> {
  const provider = getAiProvider(input.provider)
  const key = input.key.trim() || aiState.settings.keys[provider.id]?.trim() || ''
  if (!key) {
    throw new AiRequestError(
      'missing-key',
      'Add an API key in AI settings before testing the connection.',
    )
  }

  const plan = isOpenCodePlan(input.opencodePlan)
    ? input.opencodePlan
    : aiState.settings.opencodePlan
  const proxyUrl = provider.requiresProxy ? input.proxy.trim() : ''
  await testProviderConnection({
    providerId: provider.id,
    model: input.model.trim() || provider.defaultModel,
    key,
    proxyUrl,
    opencodePlan: plan,
  })
}
