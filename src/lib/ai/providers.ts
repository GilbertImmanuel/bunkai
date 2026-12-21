export type AiProviderId = 'openrouter' | 'opencode' | 'openai' | 'claude'

export type AiApiStyle = 'openai' | 'anthropic'

export {
  OPENCODE_PLANS,
  alignOpenCodeProxyPlan,
  isOpenCodePlan,
  openCodePlanLabel,
  openCodeProxyBasePath,
  type OpenCodePlan,
} from './bridgeProtocol'

interface AiProviderBase {
  id: AiProviderId
  label: string
  defaultModel: string
  apiStyle: AiApiStyle
  maxTokensField: 'max_tokens' | 'max_completion_tokens'
  supportsJsonMode: boolean
  keyPlaceholder: string
  keyUrl: string
  note?: string
}

/** A provider the browser calls directly. The endpoint is required. */
export interface DirectAiProvider extends AiProviderBase {
  requiresProxy: false
  endpoint: string
}

/** A provider reached through a loopback bridge. `endpoint` is never used. */
export interface ProxiedAiProvider extends AiProviderBase {
  requiresProxy: true
  endpoint: ''
  proxyPlaceholder: string
}

export type AiProvider = DirectAiProvider | ProxiedAiProvider

const MAX_COMPLETION_TOKENS = 'max_completion_tokens'

export const AI_PROVIDERS: AiProvider[] = [
  {
    id: 'openrouter',
    label: 'OpenRouter',
    defaultModel: 'openrouter/auto',
    apiStyle: 'openai',
    maxTokensField: MAX_COMPLETION_TOKENS,
    supportsJsonMode: true,
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    requiresProxy: false,
    keyPlaceholder: 'sk-or-v1-…',
    keyUrl: 'https://openrouter.ai/keys',
  },
  {
    id: 'opencode',
    label: 'OpenCode',
    defaultModel: 'deepseek-v4.1-flash',
    apiStyle: 'openai',
    maxTokensField: 'max_tokens',
    supportsJsonMode: true,
    endpoint: '',
    requiresProxy: true,
    proxyPlaceholder: 'Built-in bridge, or http://127.0.0.1:8787/go/v1',
    keyPlaceholder: 'OpenCode Console API key',
    keyUrl: 'https://opencode.ai/console',
    note: 'OpenCode Go and Zen block direct browser calls. Bunkai bridges them locally when you run bun run dev or bun run preview; a static-hosted copy needs bun run proxy.',
  },
  {
    id: 'openai',
    label: 'OpenAI',
    defaultModel: 'gpt-5.2',
    apiStyle: 'openai',
    maxTokensField: MAX_COMPLETION_TOKENS,
    supportsJsonMode: true,
    endpoint: 'https://api.openai.com/v1/chat/completions',
    requiresProxy: false,
    keyPlaceholder: 'sk-…',
    keyUrl: 'https://platform.openai.com/api-keys',
  },
  {
    id: 'claude',
    label: 'Claude',
    defaultModel: 'claude-sonnet-4-6',
    apiStyle: 'anthropic',
    maxTokensField: 'max_tokens',
    supportsJsonMode: false,
    endpoint: 'https://api.anthropic.com/v1/messages',
    requiresProxy: false,
    keyPlaceholder: 'sk-ant-…',
    keyUrl: 'https://console.anthropic.com/settings/keys',
  },
]

export function getAiProvider(id: AiProviderId): AiProvider {
  return AI_PROVIDERS.find((provider) => provider.id === id) ?? AI_PROVIDERS[0]
}

export function isAiProviderId(value: unknown): value is AiProviderId {
  return AI_PROVIDERS.some((provider) => provider.id === value)
}
