import type {
  Chunk,
  ChunkColor,
  ConstructionStep,
  Example,
  FuriganaSegment,
  Session,
  TranslationPart,
} from '../data/types'
import { AiBreakdown } from '../data/schema'
import { getAiProvider, type AiProvider, type AiProviderId } from './providers'
import {
  BUNKAI_CLIENT_VERSION,
  CLIENT_VERSION_HEADER,
  REQUEST_ID_HEADER,
  isLoopbackWebOrigin,
  isOpenCodePlan,
  openCodeProxyBasePath,
  type OpenCodePlan,
} from './bridgeProtocol'
import { SYSTEM_PROMPT } from './prompt'
import { AiRequestError } from '../ui/errorCopy'
import {
  MAX_AI_CHUNKS,
  MAX_AI_CONSTRUCTION_STEPS,
  MAX_AI_EXAMPLES,
  MAX_AI_FURIGANA_SEGMENTS,
  MAX_AI_NATURAL_PARTS,
  MAX_AI_SENTENCE_NOTES,
  MAX_LONG_TEXT_LENGTH,
  MAX_LOOKUP_LENGTH,
  MAX_SHORT_TEXT_LENGTH,
  MAX_TEXT_LENGTH,
} from '../data/limits'
import {
  chunksRebuildSentence,
  isKanaText,
  isMostlyJapanese,
  validateJapaneseSentence,
} from '../utils/japanese'
import { ResponseLimitError, readLimitedText } from '../utils/limitedResponse'

export { AiRequestError, aiErrorMessage } from '../ui/errorCopy'
export type { AiErrorKind } from '../ui/errorCopy'

const MAX_AI_RESPONSE_BYTES = 256 * 1024
const MAX_AI_ENRICHMENT_ENTRIES = 200
const BREAKDOWN_BUDGET_MS = 200_000
const BREAKDOWN_ATTEMPT_MS = 200_000
const BREAKDOWN_REPAIR_MIN_MS = 10_000
// Standard response ceiling shared by every provider. The current provider
// models allow at least 128k output tokens (DeepSeek V4.1 Flash 384k); T3
// Code caps OpenCode output at OpenCode's own 32k default. 32k leaves room
// for reasoning tokens without forcing extra generation.
const BREAKDOWN_MAX_TOKENS = 32_000

const TRAILING_PUNCTUATION = /^[。．.!！?？、,，」』）)】]+$/

function contentError(message: string, detail: string): AiRequestError {
  return new AiRequestError('content', message, { detail })
}

function timeoutError(): AiRequestError {
  return new AiRequestError('timeout', 'The request timed out. Try again.', { detail: 'timeout' })
}

function requireApiKey(
  rawKey: string,
  message = 'Add an API key in AI settings, or continue in sample mode.',
): string {
  const key = rawKey.trim()
  if (!key) throw new AiRequestError('missing-key', message, { detail: 'missing-key' })
  return key
}

const SESSION_ENRICHMENT_PROMPT = `You enrich a saved Japanese breakdown by aligning its English translation and adding furigana. Return ONLY a JSON object. Do not use markdown fences, comments, or prose.

The JSON must have this exact shape:
{
  "naturalParts": [
    { "text": "English text including its spaces", "chunk": 1 },
    { "text": "more text.", "chunk": 0 }
  ],
  "chunks": [
    {
      "n": 1,
      "furigana": [
        { "text": "田中", "reading": "たなか", "kind": "name" },
        { "text": "さんは" }
      ]
    }
  ]
}

Rules:
- Concatenate all naturalParts text values in order. The result must equal natural exactly, including spaces and punctuation.
- Each naturalParts part maps to the chunk that supplies its meaning. Use chunk 0 only when no chunk matches. The English word order may differ from the Japanese; a chunk number may appear more than once. Use the 1-based position in the chunks array, not the color value.
- For each input chunk that contains kanji, return one chunks entry with that chunk's n and a furigana array. Furigana text values must concatenate exactly to that chunk's jp text, in order.
- Furigana readings are hiragana for the kanji portion only; keep okurigana outside the ruby, e.g. 動いた → 動 (うご) + いた.
- Use kind "name" for proper names (people, places, organizations) and "word" for ordinary kanji vocabulary. Omit reading and kind on kana-only parts. If a reading is uncertain, omit it rather than guess.
- Omit chunks that contain no kanji. If neither a usable natural mapping nor any furigana can be produced, return an empty object.
- Return valid JSON only.`

export interface AiRequestOptions {
  providerId: AiProviderId
  model: string
  key: string
  proxyUrl?: string
  opencodePlan?: OpenCodePlan
  sentence: string
  fetchImpl?: typeof fetch
  now?: Date
}

export interface AiUsage {
  inputTokens: number
  outputTokens: number
}

export interface RecordedBreakdown {
  session: Session
  raw: string
  repairs: string[]
  usage: AiUsage | null
  latencyMs: number
}

export interface RecordedBreakdownOptions extends AiRequestOptions {
  /** Recording can use a longer deadline than the interactive app. */
  timeoutMs?: number
}

interface CallModelOptions {
  provider: AiProvider
  model: string
  apiKey: string
  proxyUrl?: string
  opencodePlan?: OpenCodePlan
  systemPrompt: string
  userMessage: string
  maxTokens: number
  deadlineMs: number
  fetchImpl?: typeof fetch
  /** False for connection checks: any 2xx response passes and the body is cancelled. */
  readBody?: boolean
}

interface CallModelResult {
  text: string
  usage?: { input?: number; output?: number }
  finishReason?: string
  requestId: string
}

type ModelBodyResult = Omit<CallModelResult, 'requestId'>

const CSP_LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1'])

function invalidProxy(message: string): AiRequestError {
  return new AiRequestError('invalid-proxy', message, { detail: 'invalid-proxy' })
}

/**
 * Canonicalizes the user-supplied OpenCode bridge URL. Only loopback HTTP
 * endpoints and same-origin proxies accepted by the CSP are allowed;
 * credentials, protocol-relative URLs, query strings, and fragments are
 * rejected.
 */
export function normalizeProxyEndpoint(proxy: string, opencodePlan?: OpenCodePlan): string {
  const trimmed = proxy.trim()
  if (!trimmed) {
    throw new AiRequestError('missing-proxy', 'OpenCode needs a proxy endpoint in AI settings.', {
      detail: 'missing-proxy',
    })
  }

  if (trimmed.startsWith('//')) {
    throw invalidProxy(
      'Use the built-in bridge, an HTTP proxy on localhost, or a same-origin proxy.',
    )
  }

  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
  if (!hasScheme && !trimmed.startsWith('/')) {
    throw invalidProxy('The OpenCode proxy endpoint is not a valid URL.')
  }

  const base = typeof window !== 'undefined' ? window.location.origin : 'http://localhost'
  let url: URL
  try {
    url = new URL(trimmed, base)
  } catch {
    throw invalidProxy('The OpenCode proxy endpoint is not a valid URL.')
  }

  if (url.username || url.password) {
    throw invalidProxy('The proxy URL must not include a username or password.')
  }

  const isLoopback = url.protocol === 'http:' && CSP_LOOPBACK_HOSTS.has(url.hostname)
  const isSameOrigin = typeof window !== 'undefined' && url.origin === window.location.origin
  if (!isLoopback && !isSameOrigin) {
    throw invalidProxy(
      'Use the built-in bridge, an HTTP proxy on localhost, or a same-origin proxy.',
    )
  }

  if (url.search || url.hash) {
    throw invalidProxy('The proxy URL must not include a query string or fragment.')
  }

  let path = url.pathname.replace(/\/+$/, '')
  if (!path) {
    path = isOpenCodePlan(opencodePlan) ? `/${opencodePlan}/v1` : '/v1'
  }
  if (isOpenCodePlan(opencodePlan)) {
    path = path.replace(/\/(go|zen)\/v1(?=\/|$)/, `/${opencodePlan}/v1`)
  }
  if (!path.endsWith('/chat/completions')) {
    path = `${path}/chat/completions`
  }

  url.pathname = path
  return url.toString()
}

function requestHeaders(
  provider: AiProvider,
  key: string,
  requestId: string,
): Record<string, string> {
  if (provider.apiStyle === 'anthropic') {
    return {
      'Content-Type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    }
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${key}`,
  }

  if (provider.id === 'openrouter') {
    headers['X-OpenRouter-Title'] = 'Bunkai'
    if (typeof window !== 'undefined' && window.location?.origin) {
      headers['HTTP-Referer'] = window.location.origin
    }
  }

  if (provider.requiresProxy) {
    headers[CLIENT_VERSION_HEADER] = BUNKAI_CLIENT_VERSION
    headers[REQUEST_ID_HEADER] = requestId
  }

  return headers
}

function mapStatus(provider: AiProvider, status: number): AiRequestError {
  const meta = { detail: `http-${status}`, status }

  if (status === 401 || status === 403) {
    return new AiRequestError(
      'invalid-key',
      'The API key was rejected. Check it in AI settings, or continue with the sample.',
      meta,
    )
  }

  if (status === 429) {
    return new AiRequestError(
      'rate-limit',
      'The provider is rate-limiting requests. Wait a moment and try again.',
      meta,
    )
  }

  if (status === 404 || status === 405) {
    return new AiRequestError(
      'model',
      'The model was not found. Check the model name in AI settings.',
      meta,
    )
  }

  if (status === 400) {
    return new AiRequestError(
      'model',
      'The provider rejected the request. Check the model name in AI settings and try again.',
      meta,
    )
  }

  if (status >= 500) {
    return new AiRequestError(
      'provider',
      provider.requiresProxy
        ? 'OpenCode is unavailable. Check your internet connection and try again.'
        : `${provider.label} is unavailable right now. Try again later.`,
      meta,
    )
  }

  return new AiRequestError(
    'provider',
    'The provider could not complete the breakdown. Try again or use the sample.',
    meta,
  )
}

async function withDeadline<T>(
  timeoutMs: number,
  task: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  try {
    return await task(controller.signal)
  } catch (error) {
    if (timedOut && !(error instanceof AiRequestError)) {
      throw timeoutError()
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

function contentString(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''

  return content
    .map((part) => {
      if (typeof part === 'string') return part
      if (part && typeof part === 'object' && 'text' in part) {
        const text = (part as { text?: unknown }).text
        return typeof text === 'string' ? text : ''
      }
      return ''
    })
    .filter(Boolean)
    .join('\n')
}

function usageNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.round(value)
    : null
}

function usageFromResponse(data: object): ModelBodyResult['usage'] | undefined {
  const usage = (data as { usage?: unknown }).usage
  if (!usage || typeof usage !== 'object') return undefined

  const record = usage as Record<string, unknown>
  const input = usageNumber(record.prompt_tokens) ?? usageNumber(record.input_tokens)
  const output = usageNumber(record.completion_tokens) ?? usageNumber(record.output_tokens)

  if (input === null && output === null) return undefined
  const result: { input?: number; output?: number } = {}
  if (input !== null) result.input = input
  if (output !== null) result.output = output
  return result
}

function usageFromResult(usage: ModelBodyResult['usage']): AiUsage | null {
  if (!usage) return null
  return { inputTokens: usage.input ?? 0, outputTokens: usage.output ?? 0 }
}

function normalizeFinishReason(value: unknown): unknown {
  return value === 'max_tokens' ? 'length' : value
}

async function readResponse(
  response: Response,
  provider: AiProvider,
  signal: AbortSignal,
  onResponseBytes?: (bytes: number) => void,
): Promise<ModelBodyResult> {
  let bodyText: string
  let responseBytes = 0
  try {
    bodyText = await readLimitedText(response, MAX_AI_RESPONSE_BYTES, signal, (bytes) => {
      responseBytes = bytes
      onResponseBytes?.(bytes)
    })
  } catch (error) {
    if (error instanceof ResponseLimitError) {
      throw new AiRequestError(
        'format',
        'The provider returned too much data. Try again or use the sample.',
        { detail: 'response-too-large' },
      )
    }
    throw error
  }

  let data: unknown
  try {
    data = JSON.parse(bodyText)
  } catch {
    throw new AiRequestError(
      'format',
      'The provider returned an unreadable response. Try again or use the sample.',
      { detail: 'invalid-json', responseBytes },
    )
  }

  if (!data || typeof data !== 'object') {
    throw new AiRequestError(
      'format',
      'The provider returned an empty response. Try again or use the sample.',
      { detail: 'empty-response', responseBytes },
    )
  }

  let text: string
  let rawFinishReason: unknown

  if (provider.apiStyle === 'anthropic') {
    text = contentString((data as { content?: unknown }).content)
    rawFinishReason = (data as { stop_reason?: unknown }).stop_reason
  } else {
    const choices = (data as { choices?: unknown }).choices
    const choice = Array.isArray(choices)
      ? (choices[0] as Record<string, unknown> | undefined)
      : undefined
    const errorMessage = choice?.error
    if (errorMessage && typeof errorMessage === 'object' && 'message' in errorMessage) {
      throw new AiRequestError(
        'provider',
        'The provider could not complete the breakdown. Try again or use the sample.',
        { detail: 'provider-error', responseBytes },
      )
    }

    const message = choice?.message as { content?: unknown } | undefined
    text = contentString(message?.content)
    rawFinishReason = choice?.finish_reason
  }

  const finishReason = normalizeFinishReason(rawFinishReason)
  if (!text && finishReason !== 'length') {
    throw new AiRequestError(
      'format',
      'The provider returned an empty breakdown. Try again or use the sample.',
      { detail: 'empty-text', responseBytes },
    )
  }

  const result: ModelBodyResult = { text }
  const usage = usageFromResponse(data)
  if (usage) result.usage = usage
  if (typeof finishReason === 'string' && finishReason) result.finishReason = finishReason
  return result
}

interface ResolvedProxyEndpoint {
  endpoint: string
  builtIn: boolean
}

function resolveProxyEndpoint(
  provider: AiProvider,
  proxyUrl?: string,
  opencodePlan?: OpenCodePlan,
): ResolvedProxyEndpoint {
  if (!provider.requiresProxy) return { endpoint: provider.endpoint, builtIn: false }

  const plan = isOpenCodePlan(opencodePlan) ? opencodePlan : 'go'
  const trimmed = (proxyUrl ?? '').trim()
  if (trimmed) return { endpoint: normalizeProxyEndpoint(trimmed, plan), builtIn: false }

  if (typeof window === 'undefined' || !window.location?.origin) {
    throw new AiRequestError('missing-proxy', 'OpenCode needs a proxy endpoint in AI settings.', {
      detail: 'missing-proxy',
    })
  }
  if (!isLoopbackWebOrigin(window.location.origin)) {
    throw new AiRequestError(
      'missing-proxy',
      'The built-in OpenCode bridge is only available when Bunkai runs on localhost. Start bun run proxy and enter its URL in AI settings.',
      { detail: 'bridge-unavailable' },
    )
  }
  return { endpoint: normalizeProxyEndpoint(openCodeProxyBasePath(plan)), builtIn: true }
}

function createRequestId(): string {
  const cryptoApi = globalThis.crypto
  if (typeof cryptoApi?.randomUUID === 'function') return cryptoApi.randomUUID()
  return `bq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

function attachRequestId(
  error: AiRequestError,
  requestId: string,
  referenceInMessage: boolean,
): AiRequestError {
  const id = error.requestId ?? requestId
  const message =
    referenceInMessage && !error.message.includes(id)
      ? `${error.message} Reference: ${id}.`
      : error.message
  return new AiRequestError(error.kind, message, {
    detail: error.detail,
    issues: error.issues,
    status: error.status,
    attempts: error.attempts,
    attemptMs: error.attemptMs,
    responseBytes: error.responseBytes,
    truncated: error.truncated,
    requestId: id,
  })
}

function ensureRequestId(
  error: unknown,
  requestId: string | undefined,
  referenceInMessage: boolean,
): unknown {
  if (!(error instanceof AiRequestError) || !requestId || error.requestId) return error
  return attachRequestId(error, requestId, referenceInMessage)
}

function bridgeUnavailableError(status: number, requestId: string): AiRequestError {
  return new AiRequestError(
    'missing-proxy',
    'The built-in OpenCode bridge is not available on this origin. Run the app locally with bun run dev or bun run preview, or start the standalone bridge with bun run proxy and paste its URL in AI settings.',
    { detail: 'bridge-unavailable', status, requestId },
  )
}

async function requestModel(
  options: CallModelOptions,
  onResponseBytes?: (bytes: number) => void,
): Promise<CallModelResult> {
  const { provider } = options
  const resolved = resolveProxyEndpoint(provider, options.proxyUrl, options.opencodePlan)
  const requestId = createRequestId()
  const model = options.model.trim() || provider.defaultModel
  const body: Record<string, unknown> = {
    model,
    [provider.maxTokensField]: options.maxTokens,
    messages:
      provider.apiStyle === 'anthropic'
        ? [{ role: 'user', content: options.userMessage }]
        : [
            { role: 'system', content: options.systemPrompt },
            { role: 'user', content: options.userMessage },
          ],
  }
  if (provider.apiStyle === 'anthropic') {
    body.system = options.systemPrompt
  } else if (provider.supportsJsonMode) {
    body.response_format = { type: 'json_object' }
  }

  try {
    return await withDeadline(options.deadlineMs, async (signal) => {
      let policyBlocked = false
      const onPolicyViolation = () => {
        policyBlocked = true
      }
      const canListenPolicy =
        typeof window !== 'undefined' &&
        typeof window.addEventListener === 'function' &&
        typeof window.removeEventListener === 'function'
      if (canListenPolicy) window.addEventListener('securitypolicyviolation', onPolicyViolation)

      try {
        const response = await (options.fetchImpl ?? fetch)(resolved.endpoint, {
          method: 'POST',
          headers: requestHeaders(provider, options.apiKey, requestId),
          body: JSON.stringify(body),
          signal,
        })
        const bridgeHandled = response.headers.get('x-bunkai-bridge') === '1'
        const bridgeError = bridgeHandled ? response.headers.get('x-bunkai-bridge-error') : null
        const jsonResponse = (response.headers.get('content-type') ?? '')
          .toLowerCase()
          .includes('application/json')
        if (!response.ok) {
          await response.body?.cancel().catch(() => {})
          if (resolved.builtIn && !bridgeHandled) {
            throw bridgeUnavailableError(response.status, requestId)
          }
          if (bridgeError === 'response-too-large') {
            throw new AiRequestError(
              'format',
              'The provider returned too much data. Try again or use the sample.',
              { detail: 'response-too-large', status: response.status },
            )
          }
          if (bridgeError === 'request-too-large') {
            throw new AiRequestError(
              'format',
              'The request was too large for OpenCode. Try a shorter sentence.',
              { detail: 'request-too-large', status: response.status },
            )
          }
          if (bridgeError === 'origin-not-allowed' || bridgeError === 'forbidden-origin') {
            throw new AiRequestError(
              'network',
              'The OpenCode bridge did not allow this page origin. Open the app from localhost or check the bridge origin settings.',
              { detail: bridgeError, status: response.status },
            )
          }
          if (bridgeError === 'forbidden-host' || bridgeError === 'bridge-error') {
            throw new AiRequestError(
              'missing-proxy',
              'The built-in OpenCode bridge is unavailable for this host. Open the app from localhost or start the standalone bridge with bun run proxy and enter its URL in AI settings.',
              { detail: 'bridge-unavailable', status: response.status },
            )
          }
          if (bridgeError === 'not-found' || bridgeError === 'method-not-allowed') {
            throw new AiRequestError(
              'invalid-proxy',
              'The OpenCode bridge did not recognize that path. Point Proxy base URL at /go/v1 or /zen/v1 in AI settings.',
              { detail: 'bridge-not-found', status: response.status },
            )
          }
          if (
            provider.requiresProxy &&
            !bridgeHandled &&
            !jsonResponse &&
            (response.status === 403 || response.status === 404 || response.status === 405)
          ) {
            throw new AiRequestError(
              'invalid-proxy',
              'The OpenCode bridge was not found at that URL. Check the Proxy base URL in AI settings (for example http://127.0.0.1:8787/go/v1).',
              { detail: 'bridge-unavailable', status: response.status },
            )
          }
          throw mapStatus(provider, response.status)
        }
        if (resolved.builtIn && !bridgeHandled) {
          await response.body?.cancel().catch(() => {})
          throw bridgeUnavailableError(response.status, requestId)
        }
        if (provider.requiresProxy && !jsonResponse) {
          await response.body?.cancel().catch(() => {})
          throw new AiRequestError(
            'invalid-proxy',
            'The OpenCode bridge returned a non-JSON response. Check the Proxy base URL in AI settings.',
            { detail: 'bridge-unavailable', status: response.status },
          )
        }
        if (options.readBody === false) {
          await response.body?.cancel().catch(() => {})
          return { text: '', requestId }
        }
        const result = await readResponse(response, provider, signal, onResponseBytes)
        return { ...result, requestId }
      } catch (error) {
        if (error instanceof AiRequestError) {
          throw attachRequestId(error, requestId, provider.requiresProxy)
        }
        if (signal.aborted) throw error

        const name = (error as { name?: string } | null)?.name
        if (name === 'AbortError') {
          throw attachRequestId(timeoutError(), requestId, provider.requiresProxy)
        }
        if (policyBlocked) {
          throw attachRequestId(
            new AiRequestError(
              'blocked',
              'The browser security policy blocked the provider request. Check the Content Security Policy or extension settings.',
              { detail: 'blocked' },
            ),
            requestId,
            provider.requiresProxy,
          )
        }
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          throw attachRequestId(
            new AiRequestError('network', 'You appear to be offline. Reconnect and try again.', {
              detail: 'offline',
            }),
            requestId,
            provider.requiresProxy,
          )
        }

        const message = provider.requiresProxy
          ? resolved.builtIn
            ? 'Could not reach the built-in OpenCode bridge. Restart the local app server and try again.'
            : 'Could not reach the OpenCode bridge. Check that it is running and allows this origin.'
          : `Could not reach ${provider.label} from this browser. It may block direct browser requests.`
        throw attachRequestId(
          new AiRequestError('network', message, {
            detail: provider.requiresProxy
              ? resolved.builtIn
                ? 'bridge-network'
                : 'proxy-network'
              : 'network',
          }),
          requestId,
          provider.requiresProxy,
        )
      } finally {
        if (canListenPolicy)
          window.removeEventListener('securitypolicyviolation', onPolicyViolation)
      }
    })
  } catch (error) {
    if (error instanceof AiRequestError) {
      if (error.requestId) throw error
      throw attachRequestId(error, requestId, provider.requiresProxy)
    }
    throw error
  }
}

export async function callModel(options: CallModelOptions): Promise<CallModelResult> {
  return requestModel(options)
}

function stringValue(value: unknown, max = MAX_TEXT_LENGTH): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function stringArray(value: unknown, repairs: string[]): string[] {
  if (typeof value === 'string') {
    const text = stringValue(value)
    repairs.push('sentenceNote adjusted')
    return text ? [text] : []
  }
  if (!Array.isArray(value)) {
    repairs.push('sentenceNote adjusted')
    return []
  }
  const notes: string[] = []
  let adjusted = value.length > MAX_AI_SENTENCE_NOTES
  for (const item of value.slice(0, MAX_AI_SENTENCE_NOTES)) {
    const text = stringValue(item)
    if (typeof item !== 'string' || item !== text) adjusted = true
    if (text) notes.push(text)
    else adjusted = true
  }
  if (adjusted) repairs.push('sentenceNote adjusted')
  return notes
}

function constructionSteps(value: unknown, repairs: string[], label: number): ConstructionStep[] {
  if (!Array.isArray(value)) {
    repairs.push(`chunk ${label}: construction defaulted`)
    return []
  }

  const steps: ConstructionStep[] = []
  let adjusted = value.length > MAX_AI_CONSTRUCTION_STEPS
  for (const step of value.slice(0, MAX_AI_CONSTRUCTION_STEPS)) {
    if (!step || typeof step !== 'object') {
      adjusted = true
      continue
    }
    const raw = step as Record<string, unknown>
    const jp = stringValue(raw.jp, MAX_SHORT_TEXT_LENGTH)
    const en = stringValue(raw.en, MAX_SHORT_TEXT_LENGTH)
    if (raw.jp !== jp || raw.en !== en) adjusted = true
    if (jp && en) steps.push({ jp, en })
    else adjusted = true
  }
  if (adjusted) repairs.push(`chunk ${label}: construction adjusted`)
  return steps
}

function examples(value: unknown, repairs: string[], label: number): Example[] {
  if (!Array.isArray(value)) {
    repairs.push(`chunk ${label}: examples defaulted`)
    return []
  }

  const items: Example[] = []
  let adjusted = value.length > MAX_AI_EXAMPLES
  for (const example of value.slice(0, MAX_AI_EXAMPLES)) {
    if (!example || typeof example !== 'object') {
      adjusted = true
      continue
    }
    const raw = example as Record<string, unknown>
    const jp = stringValue(raw.jp, MAX_SHORT_TEXT_LENGTH)
    const en = stringValue(raw.en, MAX_SHORT_TEXT_LENGTH)
    if (raw.jp !== jp || raw.en !== en) adjusted = true
    if (jp && en) items.push({ jp, en })
    else adjusted = true
  }
  if (adjusted) repairs.push(`chunk ${label}: examples adjusted`)
  return items
}

function colorValue(value: unknown, index: number, repairs: string[], label: number): ChunkColor {
  const numeric = typeof value === 'number' ? value : Number(value)
  if (Number.isInteger(numeric) && numeric >= 1 && numeric <= 6) {
    return numeric as ChunkColor
  }
  repairs.push(`chunk ${label}: color defaulted`)
  return ((index % 6) + 1) as ChunkColor
}

function joinNaturalText(previous: string, next: string): string {
  if (!previous) return next
  if (/\s$/.test(previous) && /^\s/.test(next)) return next.replace(/^\s+/, '')
  if (/\s$/.test(previous) || /^\s/.test(next)) return next
  if (/^[.,!?;:’'”…—–-]/.test(next)) return next
  if (/[(‘“]$/.test(previous)) return next
  return ` ${next}`
}

function appendFuriganaTail(
  segments: FuriganaSegment[] | undefined,
  remainder: string,
): FuriganaSegment[] | undefined {
  if (!segments?.length) return segments
  const tail = segments[segments.length - 1]
  if (!tail.reading) return [...segments.slice(0, -1), { ...tail, text: tail.text + remainder }]
  return segments.length < MAX_AI_FURIGANA_SEGMENTS ? [...segments, { text: remainder }] : undefined
}

function furiganaSegments(
  value: unknown,
  jp: string,
  repairs?: string[],
  label = 0,
): FuriganaSegment[] | undefined {
  if (!Array.isArray(value)) return undefined

  const segments: FuriganaSegment[] = []
  let hasReading = false
  let adjusted = value.length > MAX_AI_FURIGANA_SEGMENTS

  for (const item of value.slice(0, MAX_AI_FURIGANA_SEGMENTS)) {
    if (!item || typeof item !== 'object') {
      adjusted = true
      continue
    }
    const raw = item as Record<string, unknown>
    const rawText = raw.text
    const text = typeof rawText === 'string' ? rawText.slice(0, MAX_SHORT_TEXT_LENGTH) : ''
    if (!text) {
      adjusted = true
      continue
    }
    if (rawText !== text) adjusted = true

    const rawReading = raw.reading
    const reading = stringValue(rawReading, MAX_SHORT_TEXT_LENGTH)
    if (rawReading !== undefined && rawReading !== reading) adjusted = true
    const kind = raw.kind === 'name' || raw.kind === 'word' ? raw.kind : undefined
    if (raw.kind !== undefined && kind === undefined) adjusted = true

    if (reading) {
      segments.push({ text, reading, kind: kind ?? 'word' })
      hasReading = true
    } else {
      segments.push({ text })
    }
  }

  if (!hasReading) return undefined
  const joined = segments.map((segment) => segment.text).join('')
  if (joined === jp) {
    if (adjusted) repairs?.push(`chunk ${label}: furigana adjusted`)
    return segments
  }

  if (jp.startsWith(joined)) {
    const remainder = jp.slice(joined.length)
    if (TRAILING_PUNCTUATION.test(remainder)) {
      const next = appendFuriganaTail(segments, remainder)
      if (!next) return undefined
      if (adjusted) repairs?.push(`chunk ${label}: furigana adjusted`)
      repairs?.push(`chunk ${label}: furigana punctuation repaired`)
      return next
    }
  }

  return undefined
}

function naturalParts(
  value: unknown,
  natural: string,
  chunks: Array<{ n: number }>,
  repairs?: string[],
): TranslationPart[] | undefined {
  if (!natural || !Array.isArray(value)) return undefined

  const parts: TranslationPart[] = []
  let joined = ''
  let adjusted = value.length > MAX_AI_NATURAL_PARTS

  for (const item of value.slice(0, MAX_AI_NATURAL_PARTS)) {
    if (!item || typeof item !== 'object') {
      adjusted = true
      continue
    }
    const raw = item as Record<string, unknown>
    const rawText = typeof raw.text === 'string' ? raw.text.slice(0, MAX_TEXT_LENGTH) : ''
    if (!rawText) {
      adjusted = true
      continue
    }
    if (raw.text !== rawText) adjusted = true

    const joinedText = joinNaturalText(joined, rawText)
    if (!joinedText) {
      adjusted = true
      continue
    }
    const text = joinedText.slice(0, MAX_TEXT_LENGTH)
    if (joined && text !== rawText) adjusted = true
    if (text !== joinedText) adjusted = true

    const rawChunk = raw.chunk
    const chunkNumber = typeof rawChunk === 'number' ? rawChunk : Number(rawChunk)
    const chunk = Number.isInteger(chunkNumber)
      ? chunks.find((entry) => entry.n === chunkNumber)
      : undefined
    if (rawChunk !== undefined) {
      if (typeof rawChunk !== 'number' || (chunkNumber !== 0 && !chunk)) adjusted = true
    }

    joined += text
    parts.push(chunk ? { text, chunk: chunk.n } : { text })
  }

  if (parts.length === 0) return undefined
  if (joined !== natural) return undefined
  if (adjusted) repairs?.push('naturalParts adjusted')
  return parts
}

function extractJsonObject(text: string): object | null {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    const parsed: unknown = JSON.parse(text.slice(start, end + 1))
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

export function parseAiBreakdown(
  text: string,
  sentence: string,
  now: Date = new Date(),
): { session: Session; repairs: string[] } {
  const input = sentence.trim()
  const inputCheck = validateJapaneseSentence(input)
  if (!inputCheck.ok) throw contentError(inputCheck.message, 'invalid-input')

  const parsed = extractJsonObject(text)
  if (!parsed) {
    throw new AiRequestError(
      'format',
      'The model returned a breakdown in an unexpected format. Try again or use the sample.',
      { detail: 'invalid-format' },
    )
  }

  const raw = parsed as Record<string, unknown>
  const rawChunks = Array.isArray(raw.chunks) ? raw.chunks : []
  const chunks: Chunk[] = []
  const repairs: string[] = []
  let joinedChunks = ''

  for (const [index, value] of rawChunks.entries()) {
    if (!value || typeof value !== 'object') {
      repairs.push(`raw chunk ${index + 1}: skipped`)
      continue
    }
    const chunk = value as Record<string, unknown>
    const jp = stringValue(chunk.jp, MAX_TEXT_LENGTH)
    if (!jp) {
      repairs.push(`raw chunk ${index + 1}: skipped`)
      continue
    }
    if (!isMostlyJapanese(jp)) {
      throw contentError(
        'The model returned a chunk that is not Japanese. Try again.',
        'non-japanese-chunk',
      )
    }

    const kana = stringValue(chunk.kana, MAX_SHORT_TEXT_LENGTH)
    const role = stringValue(chunk.role, MAX_SHORT_TEXT_LENGTH)
    const n = chunks.length + 1
    const furigana = furiganaSegments(chunk.furigana, jp, repairs, n)
    if (chunk.furigana !== undefined && !furigana) {
      repairs.push(`chunk ${n}: furigana dropped`)
    }
    const lookup = stringValue(chunk.lookup, MAX_LOOKUP_LENGTH)

    chunks.push({
      n,
      jp,
      kana,
      gloss: stringValue(chunk.gloss, MAX_SHORT_TEXT_LENGTH),
      role,
      color: colorValue(chunk.color, index, repairs, n),
      note: stringValue(chunk.note),
      construction: constructionSteps(chunk.construction, repairs, n),
      examples: examples(chunk.examples, repairs, n),
      ...(furigana ? { furigana } : {}),
      ...(lookup ? { lookup } : {}),
    })
    joinedChunks += jp
    if (chunks.length > MAX_AI_CHUNKS) break
  }

  if (chunks.length > 0 && joinedChunks !== input && input.startsWith(joinedChunks)) {
    const remainder = input.slice(joinedChunks.length)
    if (TRAILING_PUNCTUATION.test(remainder)) {
      const last = chunks[chunks.length - 1]
      const nextFurigana = appendFuriganaTail(last.furigana, remainder)
      if (last.furigana && !nextFurigana) {
        repairs.push(`chunk ${last.n}: furigana dropped`)
      }

      const updated: Chunk = { ...last, jp: last.jp + remainder }
      if (nextFurigana) updated.furigana = nextFurigana
      else delete updated.furigana
      chunks[chunks.length - 1] = updated
      joinedChunks += remainder
      repairs.push('trailing punctuation attached')
    }
  }

  const reading = stringValue(raw.reading, MAX_LONG_TEXT_LENGTH)

  const note = stringArray(raw.sentenceNote, repairs)
  const natural = stringValue(raw.natural, MAX_LONG_TEXT_LENGTH)
  const rawNaturalParts = raw.naturalParts
  const parts = naturalParts(rawNaturalParts, natural, chunks, repairs)
  if (rawNaturalParts !== undefined && !parts) {
    repairs.push('naturalParts dropped')
  }
  const rawGloss = stringValue(raw.raw, MAX_LONG_TEXT_LENGTH)
  if (!rawGloss) repairs.push('raw gloss rebuilt from chunks')
  const session: Session = {
    id: `ai-${now.getTime()}`,
    sentence: input,
    reading,
    natural,
    ...(parts ? { naturalParts: parts } : {}),
    raw:
      rawGloss ||
      chunks
        .map((chunk) => chunk.gloss)
        .filter(Boolean)
        .join(' | ')
        .slice(0, MAX_LONG_TEXT_LENGTH),
    chunks,
    sentenceNote: note,
    createdAt: now.toISOString(),
    source: 'ai',
  }

  const validated = AiBreakdown.safeParse(session)
  if (!validated.success) {
    const chunkIssue = validated.error.issues.find((issue) => issue.path.join('.') === 'chunks')
    if (chunkIssue?.code === 'too_big') {
      throw new AiRequestError(
        'format',
        'The model returned too many chunks. Try again or use the sample.',
        { detail: 'chunk-overflow', issues: ['chunks'] },
      )
    }
    if (chunkIssue?.code === 'too_small') {
      throw new AiRequestError(
        'format',
        'The model returned no usable chunks. Try again or use the sample.',
        { detail: 'no-chunks', issues: ['chunks'] },
      )
    }
    const paths = [
      ...new Set(validated.error.issues.map((issue) => issue.path.join('.')).filter(Boolean)),
    ]
    throw new AiRequestError(
      'format',
      `The model returned an invalid breakdown (${paths.slice(0, 3).join(', ') || 'invalid fields'}). Try again or use the sample.`,
      { detail: 'schema', issues: paths },
    )
  }

  if (!chunksRebuildSentence([joinedChunks], input)) {
    throw contentError("The model's chunks do not rebuild the sentence. Try again.", 'rebuild')
  }
  if (reading && !isKanaText(reading)) {
    throw contentError(
      'The model returned an invalid sentence reading. Try again.',
      'invalid-reading',
    )
  }

  return { session: validated.data, repairs }
}

export interface SessionEnrichment {
  naturalParts: TranslationPart[]
  furigana: Array<{ n: number; furigana: FuriganaSegment[] }>
}

function enrichmentError(): AiRequestError {
  return new AiRequestError(
    'format',
    'The model could not enrich this session. Try again or regenerate the breakdown.',
    { detail: 'enrichment-format' },
  )
}

function parseSessionEnrichmentResponse(
  text: string,
  natural: string,
  chunks: Chunk[],
): SessionEnrichment {
  const parsed = extractJsonObject(text)
  if (!parsed) throw enrichmentError()

  const raw = parsed as Record<string, unknown>
  const parts = naturalParts(raw.naturalParts, natural, chunks) ?? []
  const furigana: Array<{ n: number; furigana: FuriganaSegment[] }> = []

  if (Array.isArray(raw.chunks)) {
    for (const item of raw.chunks.slice(0, MAX_AI_ENRICHMENT_ENTRIES)) {
      if (!item || typeof item !== 'object') continue
      const entry = item as Record<string, unknown>
      const n = typeof entry.n === 'number' ? entry.n : Number(entry.n)
      const chunk = Number.isInteger(n) ? chunks.find((value) => value.n === n) : undefined
      if (!chunk) continue

      const segments = furiganaSegments(entry.furigana, chunk.jp)
      if (segments) furigana.push({ n: chunk.n, furigana: segments })
    }
  }

  if (parts.length === 0 && furigana.length === 0) throw enrichmentError()

  return { naturalParts: parts, furigana }
}

function lengthError(): AiRequestError {
  return contentError(
    'The sentence is too long for the model output limit. Try a shorter sentence.',
    'length',
  )
}

function repairMessage(sentence: string, previous: string, issues: string[]): string {
  return `Sentence to analyze:\n${sentence}\n\nYour previous response was:\n${previous}\n\nFix these invalid fields and return the complete corrected JSON object:\n${issues.map((issue) => `- ${issue}`).join('\n')}`
}

function validateProxy(provider: AiProvider, proxyUrl?: string, opencodePlan?: OpenCodePlan): void {
  resolveProxyEndpoint(provider, proxyUrl, opencodePlan)
}

function attachAttemptMeta(
  error: unknown,
  attemptMs: number[],
  responseBytes?: number,
  truncated?: boolean,
): unknown {
  if (!(error instanceof AiRequestError)) return error
  return new AiRequestError(error.kind, error.message, {
    detail: error.detail,
    issues: error.issues,
    status: error.status,
    attempts: attemptMs.length,
    attemptMs,
    responseBytes: responseBytes ?? error.responseBytes,
    truncated: truncated ?? error.truncated,
    requestId: error.requestId,
  })
}

export async function requestBreakdown(options: AiRequestOptions): Promise<Session> {
  const provider = getAiProvider(options.providerId)
  const key = requireApiKey(options.key)
  validateProxy(provider, options.proxyUrl, options.opencodePlan)

  const startedAt = Date.now()
  const now = options.now ?? new Date()
  const base = {
    provider,
    model: options.model,
    apiKey: key,
    proxyUrl: options.proxyUrl,
    opencodePlan: options.opencodePlan,
    systemPrompt: SYSTEM_PROMPT,
    maxTokens: BREAKDOWN_MAX_TOKENS,
    fetchImpl: options.fetchImpl,
  }
  const attemptMs: number[] = []
  let responseBytes: number | undefined
  let attemptRequestId: string | undefined
  const attempt = async (userMessage: string, deadlineMs: number): Promise<CallModelResult> => {
    const attemptStart = Date.now()
    try {
      const result = await requestModel({ ...base, userMessage, deadlineMs }, (bytes) => {
        responseBytes = bytes
      })
      attemptRequestId = result.requestId
      return result
    } finally {
      attemptMs.push(Math.max(0, Date.now() - attemptStart))
    }
  }
  let failureResponseBytes: number | undefined
  let truncatedFailure = false

  try {
    const first = await attempt(
      `Sentence to analyze:\n${options.sentence}`,
      Math.min(BREAKDOWN_ATTEMPT_MS, Math.max(0, BREAKDOWN_BUDGET_MS - (Date.now() - startedAt))),
    )
    if (first.finishReason === 'length') {
      truncatedFailure = true
      throw lengthError()
    }

    try {
      return parseAiBreakdown(first.text, options.sentence, now).session
    } catch (error) {
      const issues =
        error instanceof AiRequestError &&
        error.kind === 'format' &&
        error.detail !== 'length' &&
        error.issues
          ? error.issues
          : undefined
      if (!issues || issues.length === 0) {
        failureResponseBytes = responseBytes
        throw error
      }

      const remaining = Math.max(0, BREAKDOWN_BUDGET_MS - (Date.now() - startedAt))
      const repair = await attempt(
        repairMessage(options.sentence, first.text, issues),
        Math.max(BREAKDOWN_REPAIR_MIN_MS, remaining),
      )
      if (repair.finishReason === 'length') {
        truncatedFailure = true
        throw lengthError()
      }
      try {
        return parseAiBreakdown(repair.text, options.sentence, now).session
      } catch (error) {
        failureResponseBytes = responseBytes
        throw error
      }
    }
  } catch (error) {
    throw attachAttemptMeta(
      ensureRequestId(error, attemptRequestId, provider.requiresProxy),
      attemptMs,
      failureResponseBytes ?? (truncatedFailure ? responseBytes : undefined),
      truncatedFailure ? true : undefined,
    )
  }
}

/**
 * Local recording path for the keyless preview. It returns the same typed
 * session as `requestBreakdown`, plus the raw model text, token usage and
 * observed latency. Never call this from the app UI.
 */
export async function requestRecordedBreakdown(
  options: RecordedBreakdownOptions,
): Promise<RecordedBreakdown> {
  const provider = getAiProvider(options.providerId)
  const key = requireApiKey(options.key)
  validateProxy(provider, options.proxyUrl, options.opencodePlan)

  const startedAt = Date.now()
  const result = await callModel({
    provider,
    model: options.model,
    apiKey: key,
    proxyUrl: options.proxyUrl,
    opencodePlan: options.opencodePlan,
    systemPrompt: SYSTEM_PROMPT,
    userMessage: `Sentence to analyze:\n${options.sentence}`,
    maxTokens: BREAKDOWN_MAX_TOKENS,
    deadlineMs: options.timeoutMs ?? 200_000,
    fetchImpl: options.fetchImpl,
  })
  const latencyMs = Math.max(0, Date.now() - startedAt)
  try {
    if (result.finishReason === 'length') throw lengthError()
    const parsed = parseAiBreakdown(result.text, options.sentence, options.now ?? new Date())
    return {
      session: parsed.session,
      raw: result.text,
      repairs: parsed.repairs,
      usage: usageFromResult(result.usage),
      latencyMs,
    }
  } catch (error) {
    throw ensureRequestId(error, result.requestId, provider.requiresProxy)
  }
}

export interface SessionEnrichmentOptions {
  providerId: AiProviderId
  model: string
  key: string
  proxyUrl?: string
  opencodePlan?: OpenCodePlan
  sentence: string
  natural: string
  chunks: Chunk[]
  fetchImpl?: typeof fetch
}

export async function requestSessionEnrichment(
  options: SessionEnrichmentOptions,
): Promise<SessionEnrichment> {
  const provider = getAiProvider(options.providerId)
  const key = requireApiKey(
    options.key,
    'Add an API key in AI settings to add colors and furigana.',
  )
  validateProxy(provider, options.proxyUrl, options.opencodePlan)

  if (!options.natural.trim()) {
    throw new AiRequestError('format', 'This session has no natural translation to color.', {
      detail: 'missing-natural',
    })
  }

  const payload = {
    sentence: options.sentence,
    natural: options.natural,
    chunks: options.chunks.map((chunk) => ({
      n: chunk.n,
      jp: chunk.jp,
      kana: chunk.kana,
      gloss: chunk.gloss,
      role: chunk.role,
    })),
  }

  const result = await callModel({
    provider,
    model: options.model,
    apiKey: key,
    proxyUrl: options.proxyUrl,
    opencodePlan: options.opencodePlan,
    systemPrompt: SESSION_ENRICHMENT_PROMPT,
    userMessage: JSON.stringify(payload),
    maxTokens: 2_400,
    deadlineMs: 200_000,
    fetchImpl: options.fetchImpl,
  })
  try {
    return parseSessionEnrichmentResponse(result.text, options.natural, options.chunks)
  } catch (error) {
    throw ensureRequestId(error, result.requestId, provider.requiresProxy)
  }
}

export async function testProviderConnection(
  options: Omit<AiRequestOptions, 'sentence' | 'now'>,
): Promise<void> {
  const provider = getAiProvider(options.providerId)
  const key = requireApiKey(
    options.key,
    'Add an API key in AI settings before testing the connection.',
  )

  validateProxy(provider, options.proxyUrl, options.opencodePlan)
  const startedAt = Date.now()
  try {
    await requestModel({
      provider,
      model: options.model,
      apiKey: key,
      proxyUrl: options.proxyUrl,
      opencodePlan: options.opencodePlan,
      systemPrompt: 'Connection test.',
      userMessage: 'Reply with exactly: OK',
      maxTokens: 8,
      deadlineMs: 20_000,
      fetchImpl: options.fetchImpl,
      readBody: false,
    })
  } catch (error) {
    throw attachAttemptMeta(error, [Math.max(0, Date.now() - startedAt)])
  }
}
