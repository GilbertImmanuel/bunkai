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
