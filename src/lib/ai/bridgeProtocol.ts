/** Shared, server-safe constants for the OpenCode bridge protocol. */
export const BUNKAI_CLIENT_VERSION = '0.2.0'

export const CLIENT_VERSION_HEADER = 'X-Bunkai-Client-Version'
export const REQUEST_ID_HEADER = 'X-Bunkai-Request-Id'

export const OPENCODE_PLANS = [
  { id: 'go', label: 'Go (subscription)', basePath: '/go/v1' },
  { id: 'zen', label: 'Zen (pay-as-you-go)', basePath: '/zen/v1' },
] as const

export type OpenCodePlan = (typeof OPENCODE_PLANS)[number]['id']

export const OPENCODE_PLAN_PATHS: Record<OpenCodePlan, string> = {
  go: '/go/v1',
  zen: '/zen/v1',
}

export function isOpenCodePlan(value: unknown): value is OpenCodePlan {
  return value === 'go' || value === 'zen'
}

export function openCodeProxyBasePath(plan: OpenCodePlan): string {
  return `/opencode${OPENCODE_PLAN_PATHS[plan]}`
}

export function openCodePlanLabel(plan: OpenCodePlan): string {
  return OPENCODE_PLANS.find((entry) => entry.id === plan)?.label ?? plan
}

const LOOPBACK_WEB_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1'])

export function isLoopbackWebOrigin(origin: string | undefined): boolean {
  if (!origin) return false
  try {
    const url = new URL(origin)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false
    return LOOPBACK_WEB_HOSTS.has(url.hostname)
  } catch {
    return false
  }
}

const LANE_PATH_SEGMENT = /\/(go|zen)\/v1(?=\/|[?#]|$)/

/**
 * Keeps a custom bridge URL's lane path in sync with the selected plan. URLs
 * without a `/go/v1` or `/zen/v1` segment are left untouched.
 */
export function alignOpenCodeProxyPlan(proxyUrl: string, plan: OpenCodePlan): string {
  return proxyUrl.trim().replace(LANE_PATH_SEGMENT, `/${plan}/v1`)
}
