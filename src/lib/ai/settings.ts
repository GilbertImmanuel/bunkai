import { getAiProvider, isAiProviderId, type AiProviderId } from './providers'
import { isLoopbackWebOrigin, isOpenCodePlan, type OpenCodePlan } from './bridgeProtocol'

export const AI_SETTINGS_KEY = 'bunkai.ai'

/** The settings record schema. Unversioned v0.1.0 records migrate to 1 on read. */
export const AI_SETTINGS_SCHEMA = 1

/**
 * Per-provider maps are keyed by provider id but open on purpose: a key for a
 * provider this build no longer knows about must survive a read and the next
 * write. Pruning unknown ids on read is how v0.1.0 lost keys when a provider
 * was renamed.
 */
export type AiSettingsMap = Record<string, string>

export interface AiSettings {
  schema: typeof AI_SETTINGS_SCHEMA
  provider: AiProviderId
  opencodePlan: OpenCodePlan
  keys: AiSettingsMap
  models: AiSettingsMap
  proxies: AiSettingsMap
}

export function defaultAiSettings(): AiSettings {
  return {
    schema: AI_SETTINGS_SCHEMA,
    provider: 'openrouter',
    opencodePlan: 'go',
    keys: {},
    models: {},
    proxies: {},
  }
}

const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

function stringMap(value: unknown): AiSettingsMap {
  if (!value || typeof value !== 'object') return {}

  const result: AiSettingsMap = {}
  for (const [id, entry] of Object.entries(value as Record<string, unknown>)) {
    if (RESERVED_KEYS.has(id)) continue
    if (typeof entry === 'string' && entry.trim()) result[id] = entry.trim()
  }
  return result
}

/**
 * Normalise anything read from storage into the current schema.
 * Unknown provider ids in the three maps are kept on purpose.
 */
function inferOpenCodePlan(rawPlan: unknown, proxies: AiSettingsMap): OpenCodePlan {
  if (isOpenCodePlan(rawPlan)) return rawPlan
  const proxy = proxies.opencode ?? ''
  if (/\/zen\/v1(?=\/|[?#]|$)/i.test(proxy)) return 'zen'
  if (/\/go\/v1(?=\/|[?#]|$)/i.test(proxy)) return 'go'
  return 'go'
}

export function migrateSettings(value: unknown): AiSettings {
  if (!value || typeof value !== 'object') return defaultAiSettings()

  const raw = value as Partial<AiSettings>
  const proxies = stringMap(raw.proxies)
  return {
    schema: AI_SETTINGS_SCHEMA,
    provider: isAiProviderId(raw.provider) ? raw.provider : 'openrouter',
    opencodePlan: inferOpenCodePlan(raw.opencodePlan, proxies),
    keys: stringMap(raw.keys),
    models: stringMap(raw.models),
    proxies,
  }
}

export function browserStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}

export function readAiSettings(): AiSettings {
  try {
    const storage = browserStorage()
    if (!storage) return defaultAiSettings()
    const raw = storage.getItem(AI_SETTINGS_KEY)
    if (!raw) return defaultAiSettings()
    return migrateSettings(JSON.parse(raw))
  } catch {
    return defaultAiSettings()
  }
}

export function writeAiSettings(settings: AiSettings): boolean {
  try {
    const storage = browserStorage()
    if (!storage) return false
    storage.setItem(AI_SETTINGS_KEY, JSON.stringify({ ...settings, schema: AI_SETTINGS_SCHEMA }))
    return true
  } catch {
    // AI settings are best-effort. The app still works in sample mode.
    return false
  }
}

export function modelFor(settings: AiSettings, providerId: AiProviderId): string {
  return settings.models[providerId]?.trim() || getAiProvider(providerId).defaultModel
}

export function proxyFor(settings: AiSettings, providerId: AiProviderId): string {
  return settings.proxies[providerId]?.trim() || ''
}

export function hasKeyFor(settings: AiSettings, providerId: AiProviderId): boolean {
  return Boolean(settings.keys[providerId]?.trim())
}

export function isProviderConfigured(settings: AiSettings, providerId: AiProviderId): boolean {
  if (!hasKeyFor(settings, providerId)) return false
  const provider = getAiProvider(providerId)
  if (!provider.requiresProxy) return true
  if (proxyFor(settings, providerId)) return true
  const origin = typeof window === 'undefined' ? undefined : window.location?.origin
  return isLoopbackWebOrigin(origin)
}

export function isActiveConfigured(settings: AiSettings): boolean {
  return isProviderConfigured(settings, settings.provider)
}

export function activeModelFor(settings: AiSettings): string {
  return modelFor(settings, settings.provider)
}

export function activeProxyFor(settings: AiSettings): string {
  return proxyFor(settings, settings.provider)
}
