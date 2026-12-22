import { createHash, randomUUID } from 'node:crypto'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import {
  BUNKAI_CLIENT_VERSION,
  CLIENT_VERSION_HEADER,
  OPENCODE_PLAN_PATHS,
  REQUEST_ID_HEADER,
  type OpenCodePlan,
} from '../../src/lib/ai/bridgeProtocol.ts'

export const PROXY_VERSION = '0.2.0'
export const BRIDGE_HOST = '127.0.0.1'
export const BRIDGE_PORT = 8787
export const MAX_REQUEST_BYTES = 256 * 1024
export const MAX_RESPONSE_BYTES = 256 * 1024

export const OPENCODE_UPSTREAM: Record<OpenCodePlan, string> = {
  go: 'https://opencode.ai/inference/go/openai/v1/chat/completions',
  zen: 'https://opencode.ai/zen/v1/chat/completions',
}

const BRIDGE_ROUTES = new Map<string, OpenCodePlan>([
  [`${OPENCODE_PLAN_PATHS.go}/chat/completions`, 'go'],
  [`${OPENCODE_PLAN_PATHS.zen}/chat/completions`, 'zen'],
])

const SAFE_ID = /^[A-Za-z0-9._-]{1,64}$/
const SAFE_LOG_VALUE = /[^A-Za-z0-9._:/-]+/g

export interface BridgeCorsOptions {
  isAllowedOrigin: (origin: string) => boolean
}

export interface BridgeOptions {
  fetchImpl?: typeof fetch
  now?: () => Date
  log?: (line: string) => void
  cors?: BridgeCorsOptions
  expectedClientVersion?: string
  proxyVersion?: string
}

export interface BridgeServerOptions extends BridgeOptions {
  host?: string
}

class RequestTooLargeError extends Error {}

class ResponseTooLargeError extends Error {}

function headerString(req: IncomingMessage, name: string): string {
  const value = req.headers[name.toLowerCase()]
  if (Array.isArray(value)) return value[0] ?? ''
  return typeof value === 'string' ? value : ''
}

function safeLogValue(value: unknown, maxLength = 96): string {
  const text = String(value ?? '')
    .replace(SAFE_LOG_VALUE, '?')
    .slice(0, maxLength)
  return text || '-'
}

function requestIdFromHeader(req: IncomingMessage): string {
  const value = headerString(req, REQUEST_ID_HEADER).trim()
  return SAFE_ID.test(value) ? value : randomUUID()
}

function logRequest(
  options: BridgeOptions,
  input: {
    method: string
    pathname: string
    status: number
    model?: string
    requestId: string
    clientVersion?: string
  },
): void {
  const now = options.now?.() ?? new Date()
  const clientVersion = input.clientVersion?.trim() ?? ''
  const expectedClientVersion = options.expectedClientVersion ?? BUNKAI_CLIENT_VERSION
  const mismatch =
    clientVersion && clientVersion !== expectedClientVersion ? ' clientMismatch=1' : ''
  const line = `[bunkai-bridge] ${now.toISOString()} ${safeLogValue(input.method, 10)} ${safeLogValue(input.pathname, 80)} ${input.status} model=${safeLogValue(input.model, 80)} request=${safeLogValue(input.requestId, 64)} client=${safeLogValue(clientVersion || '-', 24)}${mismatch}`
  try {
    options.log?.(line)
  } catch {
    // Logging must never turn a handled request into a server error.
  }
}

function errorBody(code: string): { error: { code: string } } {
  return { error: { code } }
}

function errorCodeOf(body: unknown): string | undefined {
  if (!isRecord(body)) return undefined
  const error = body.error
  if (!isRecord(error) || typeof error.code !== 'string') return undefined
  return error.code.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64) || undefined
}

export function bridgeRequestId(req: IncomingMessage): string {
  return requestIdFromHeader(req)
}

export function logBridgeRequest(
  options: BridgeOptions,
  input: {
    method: string
    pathname: string
    status: number
    model?: string
    requestId: string
    clientVersion?: string
  },
): void {
  logRequest(options, input)
}

function sendJson(res: ServerResponse, status: number, body: unknown): boolean {
  if (res.writableEnded || res.destroyed) return false
  const text = JSON.stringify(body)
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('content-length', String(Buffer.byteLength(text)))
  const code = errorCodeOf(body)
  if (code) res.setHeader('x-bunkai-bridge-error', code)
  res.end(text)
  return true
}

function handleCorsPreflight(
  req: IncomingMessage,
  res: ServerResponse,
  method: string,
  pathname: string,
  requestId: string,
  clientVersion: string,
  options: BridgeOptions,
): boolean {
  if (!options.cors) return false
  const origin = headerString(req, 'origin').trim()
  if (!origin) return false
  const allowed = options.cors.isAllowedOrigin(origin)
  if (!allowed) {
    sendJson(res, 403, errorBody('origin-not-allowed'))
    logRequest(options, {
      method,
      pathname,
      status: 403,
      requestId,
      clientVersion,
    })
    return true
  }

  res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Authorization, Content-Type, X-Bunkai-Client-Version, X-Bunkai-Request-Id',
  )
  res.setHeader('Access-Control-Expose-Headers', 'X-Bunkai-Bridge, X-Bunkai-Bridge-Error')
  res.setHeader('Access-Control-Max-Age', '600')
  res.setHeader('Access-Control-Allow-Private-Network', 'true')
  res.setHeader('Vary', 'Origin')
  res.setHeader('cache-control', 'no-store')
  res.statusCode = 204
  res.end()
  logRequest(options, {
    method,
    pathname,
    status: 204,
    requestId,
    clientVersion,
  })
  return true
}

function readRequestBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let total = 0
    let settled = false

    const fail = (error: Error): void => {
      if (settled) return
      settled = true
      reject(error)
    }

    req.on('data', (chunk: Buffer | string) => {
      if (settled) return
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      total += buffer.length
      if (total > MAX_REQUEST_BYTES) {
        fail(new RequestTooLargeError('request-too-large'))
        req.resume()
        return
      }
      chunks.push(buffer)
    })
    req.on('end', () => {
      if (settled) return
      settled = true
      resolve(Buffer.concat(chunks))
    })
    req.on('error', (error: Error) => fail(error))
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function contentToText(content: unknown): string {
  if (typeof content === 'string') return content
  return JSON.stringify(content ?? '')
}

function deriveSessionId(payload: Record<string, unknown>): string {
  const messages = Array.isArray(payload.messages) ? payload.messages : []
  const system = messages.find(
    (message): message is Record<string, unknown> => isRecord(message) && message.role === 'system',
  )
  const seed = `${String(payload.model ?? 'unknown')}\n${contentToText(system?.content)}`
  return `ses_${createHash('sha256').update(seed).digest('hex')}`
}

async function readUpstreamBody(response: Response): Promise<Buffer> {
  if (!response.body) return Buffer.alloc(0)
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value) continue
      total += value.byteLength
      if (total > MAX_RESPONSE_BYTES) {
        await reader.cancel().catch(() => {})
        throw new ResponseTooLargeError('response-too-large')
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)))
}

async function handleChat(
  req: IncomingMessage,
  res: ServerResponse,
  plan: OpenCodePlan,
  pathname: string,
  requestId: string,
  clientVersion: string,
  options: BridgeOptions,
): Promise<boolean> {
  const method = 'POST'
  const contentType = headerString(req, 'content-type').toLowerCase()
  if (!contentType.startsWith('application/json')) {
    sendJson(res, 415, errorBody('unsupported-media-type'))
    logRequest(options, { method, pathname, status: 415, requestId, clientVersion })
    return true
  }

  let rawBody: Buffer
  try {
    rawBody = await readRequestBody(req)
  } catch (error) {
    const status = error instanceof RequestTooLargeError ? 413 : 400
    const code = error instanceof RequestTooLargeError ? 'request-too-large' : 'invalid-request'
    sendJson(res, status, errorBody(code))
    logRequest(options, { method, pathname, status, requestId, clientVersion })
    return true
  }

  let payload: unknown
  try {
    payload = JSON.parse(rawBody.toString('utf8'))
  } catch {
    sendJson(res, 400, errorBody('invalid-json'))
    logRequest(options, { method, pathname, status: 400, requestId, clientVersion })
    return true
  }

  if (
    !isRecord(payload) ||
    typeof payload.model !== 'string' ||
    !payload.model.trim() ||
    !Array.isArray(payload.messages) ||
    payload.messages.length === 0
  ) {
    sendJson(res, 400, errorBody('invalid-request'))
    logRequest(options, { method, pathname, status: 400, requestId, clientVersion })
    return true
  }

  const model = payload.model.trim()
  const authorization = headerString(req, 'authorization')
  const upstreamHeaders: Record<string, string> = {
    'content-type': 'application/json',
    'user-agent': `Bunkai/${options.expectedClientVersion ?? BUNKAI_CLIENT_VERSION} (opencode-bridge)`,
    'x-opencode-session': deriveSessionId(payload),
    'x-opencode-client': 'bunkai',
  }
  if (authorization) upstreamHeaders.authorization = authorization

  const controller = new AbortController()
  let clientClosed = false
  const onClose = (): void => {
    if (!res.writableEnded) {
      clientClosed = true
      controller.abort()
    }
  }
  res.on('close', onClose)

  const fetchImpl = options.fetchImpl ?? fetch
  try {
    const upstream = await fetchImpl(OPENCODE_UPSTREAM[plan], {
      method: 'POST',
      headers: upstreamHeaders,
      body: rawBody,
      redirect: 'error',
      signal: controller.signal,
    })

    if (!upstream.ok) {
      await upstream.body?.cancel().catch(() => {})
      sendJson(res, upstream.status, errorBody('upstream-http-error'))
      logRequest(options, {
        method,
        pathname,
        status: upstream.status,
        model,
        requestId,
        clientVersion,
      })
      return true
    }

    let responseBody: Buffer
    try {
      responseBody = await readUpstreamBody(upstream)
    } catch (error) {
      if (clientClosed || controller.signal.aborted || res.destroyed) {
        logRequest(options, { method, pathname, status: 499, model, requestId, clientVersion })
        return true
      }
      const code =
        error instanceof ResponseTooLargeError ? 'response-too-large' : 'upstream-read-error'
      sendJson(res, 502, errorBody(code))
      logRequest(options, { method, pathname, status: 502, model, requestId, clientVersion })
      return true
    }

    if (clientClosed || res.destroyed) {
      logRequest(options, { method, pathname, status: 499, model, requestId, clientVersion })
      return true
    }

    res.statusCode = upstream.status
    res.setHeader('content-type', upstream.headers.get('content-type') ?? 'application/json')
    res.setHeader('cache-control', 'no-store')
    res.setHeader('content-length', String(responseBody.length))
    res.end(responseBody)
    logRequest(options, {
      method,
      pathname,
      status: upstream.status,
      model,
      requestId,
      clientVersion,
    })
    return true
  } catch {
    if (clientClosed || controller.signal.aborted || res.destroyed) {
      logRequest(options, { method, pathname, status: 499, model, requestId, clientVersion })
      return true
    }
    sendJson(res, 502, errorBody('upstream-unreachable'))
    logRequest(options, { method, pathname, status: 502, model, requestId, clientVersion })
    return true
  } finally {
    res.off('close', onClose)
  }
}

/**
 * Handles one bridge request. `pathname` is the path after any local
 * `/opencode` prefix has been stripped: `/healthz`, `/go/v1/chat/completions`
 * or `/zen/v1/chat/completions`. Returns true when it wrote the response.
 */
export async function handleBridgeRequest(
  req: IncomingMessage,
  res: ServerResponse,
  pathname: string,
  options: BridgeOptions = {},
): Promise<boolean> {
  res.setHeader('x-bunkai-bridge', '1')
  const method = (req.method ?? 'GET').toUpperCase()
  const requestId = requestIdFromHeader(req)
  const clientVersion = headerString(req, CLIENT_VERSION_HEADER).trim().slice(0, 64)
  const origin = headerString(req, 'origin').trim()
  const expectedClientVersion = options.expectedClientVersion ?? BUNKAI_CLIENT_VERSION
  const proxyVersion = options.proxyVersion ?? PROXY_VERSION

  if (options.cors) {
    const allowedOrigin = origin && options.cors.isAllowedOrigin(origin) ? origin : undefined
    res.setHeader('Vary', 'Origin')
    if (origin && !allowedOrigin) {
      sendJson(res, 403, errorBody('origin-not-allowed'))
      logRequest(options, { method, pathname, status: 403, requestId, clientVersion })
      return true
    }
    if (allowedOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin)
      res.setHeader('Access-Control-Expose-Headers', 'X-Bunkai-Bridge, X-Bunkai-Bridge-Error')
    }
  }

  if (method === 'OPTIONS') {
    if (handleCorsPreflight(req, res, method, pathname, requestId, clientVersion, options)) {
      return true
    }
    sendJson(res, 405, errorBody('method-not-allowed'))
    logRequest(options, { method, pathname, status: 405, requestId, clientVersion })
    return true
  }

  if (pathname === '/healthz') {
    if (method !== 'GET') {
      sendJson(res, 405, errorBody('method-not-allowed'))
      logRequest(options, { method, pathname, status: 405, requestId, clientVersion })
      return true
    }
    sendJson(res, 200, {
      ok: true,
      version: proxyVersion,
      clientVersion: expectedClientVersion,
      plans: ['go', 'zen'],
    })
    logRequest(options, { method, pathname, status: 200, requestId, clientVersion })
    return true
  }

  const plan = BRIDGE_ROUTES.get(pathname)
  if (!plan) {
    sendJson(res, 404, errorBody('not-found'))
    logRequest(options, { method, pathname, status: 404, requestId, clientVersion })
    return true
  }
  if (method !== 'POST') {
    sendJson(res, 405, errorBody('method-not-allowed'))
    logRequest(options, { method, pathname, status: 405, requestId, clientVersion })
    return true
  }

  return handleChat(req, res, plan, pathname, requestId, clientVersion, options)
}

export function parseAllowedOrigins(raw: string | undefined): Set<string> {
  const origins = new Set<string>()
  if (!raw?.trim()) return origins
  for (const entry of raw.split(',')) {
    const value = entry.trim()
    if (!value) continue
    try {
      const url = new URL(value)
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw new Error('unsupported protocol')
      }
      origins.add(url.origin)
    } catch {
      throw new Error(`Invalid origin in BUNKAI_ALLOWED_ORIGINS: ${value}`)
    }
  }
  return origins
}

export function isLoopbackOrigin(origin: string): boolean {
  try {
    const url = new URL(origin)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false
    return (
      url.hostname === 'localhost' ||
      url.hostname === '127.0.0.1' ||
      url.hostname === '[::1]' ||
      url.hostname === '::1'
    )
  } catch {
    return false
  }
}

export function assertLoopbackHost(host: string): string {
  const normalized = host.trim().toLowerCase()
  if (
    normalized !== '127.0.0.1' &&
    normalized !== 'localhost' &&
    normalized !== '[::1]' &&
    normalized !== '::1'
  ) {
    throw new Error('The OpenCode bridge must bind to a loopback address.')
  }
  return normalized
}

export function createBridgeServer(options: BridgeOptions = {}): Server {
  return createServer((req, res) => {
    let url: URL
    try {
      url = new URL(req.url ?? '/', `http://${BRIDGE_HOST}`)
    } catch {
      const method = (req.method ?? 'GET').toUpperCase()
      const requestId = requestIdFromHeader(req)
      const clientVersion = headerString(req, CLIENT_VERSION_HEADER).trim().slice(0, 64)
      res.setHeader('x-bunkai-bridge', '1')
      sendJson(res, 400, errorBody('invalid-url'))
      logRequest(options, {
        method,
        pathname: 'invalid-url',
        status: 400,
        requestId,
        clientVersion,
      })
      return
    }
    handleBridgeRequest(req, res, url.pathname, options).catch(() => {
      if (!res.headersSent) sendJson(res, 500, errorBody('bridge-error'))
      else if (!res.writableEnded) res.destroy()
    })
  })
}

export function isAllowedBridgeOrigin(
  origin: string,
  configuredOrigins: ReadonlySet<string> = new Set(),
): boolean {
  return isLoopbackOrigin(origin) || configuredOrigins.has(origin)
}

export function bridgeOptionsFromEnv(
  env: Record<string, string | undefined>,
  options: Pick<BridgeOptions, 'fetchImpl' | 'now' | 'log'> = {},
): BridgeOptions {
  const configuredOrigins = parseAllowedOrigins(env.BUNKAI_ALLOWED_ORIGINS)
  return {
    ...options,
    cors: {
      isAllowedOrigin: (origin) => isAllowedBridgeOrigin(origin, configuredOrigins),
    },
  }
}
