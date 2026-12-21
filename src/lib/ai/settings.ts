import { getAiProvider, isAiProviderId, type AiProviderId } from './providers'
import { isOpenCodePlan, type OpenCodePlan } from './bridgeProtocol'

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
export function migrateSettings(value: unknown): AiSettings {
  if (!value || typeof value !== 'object') return defaultAiSettings()

  const raw = value as Partial<AiSettings>
  return {
    schema: AI_SETTINGS_SCHEMA,
    provider: isAiProviderId(raw.provider) ? raw.provider : 'openrouter',
    opencodePlan: isOpenCodePlan(raw.opencodePlan) ? raw.opencodePlan : 'go',
    keys: stringMap(raw.keys),
    models: stringMap(raw.models),
    proxies: stringMap(raw.proxies),
  }
}

export function readAiSettings(): AiSettings {
  if (typeof localStorage === 'undefined') return defaultAiSettings()

  try {
    const raw = localStorage.getItem(AI_SETTINGS_KEY)
    if (!raw) return defaultAiSettings()
    return migrateSettings(JSON.parse(raw))
  } catch {
    return defaultAiSettings()
  }
}

export function writeAiSettings(settings: AiSettings): boolean {
  if (typeof localStorage === 'undefined') return false

  try {
    localStorage.setItem(
      AI_SETTINGS_KEY,
      JSON.stringify({ ...settings, schema: AI_SETTINGS_SCHEMA }),
    )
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
  return hasKeyFor(settings, providerId)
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
