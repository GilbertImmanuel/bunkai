import { createHash } from 'node:crypto'
import { createServer, request as httpRequest, type Server } from 'node:http'
import { connect, type AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  BUNKAI_CLIENT_VERSION,
  CLIENT_VERSION_HEADER,
  REQUEST_ID_HEADER,
} from '../../src/lib/ai/bridgeProtocol.ts'
import {
  assertLoopbackHost,
  BRIDGE_HOST,
  bridgeOptionsFromEnv,
  createBridgeServer,
  handleBridgeRequest,
  isAllowedBridgeOrigin,
  isLoopbackOrigin,
  MAX_REQUEST_BYTES,
  MAX_RESPONSE_BYTES,
  OPENCODE_UPSTREAM,
  parseAllowedOrigins,
  PROXY_VERSION,
  type BridgeOptions,
} from './core.ts'
import { createOpenCodeBridgeMiddleware, isLoopbackAddress } from './vitePlugin.ts'

const servers: Server[] = []

async function startBridge(options: BridgeOptions = {}): Promise<string> {
  const server = createBridgeServer(options)
  servers.push(server)
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, BRIDGE_HOST, () => resolve())
  })
  const address = server.address() as AddressInfo
  return `http://${BRIDGE_HOST}:${address.port}`
}

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((resolve) => {
          server.close(() => resolve())
        }),
    ),
  )
})

function chatBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    model: 'deepseek-v4.1-flash',
    max_tokens: 32_000,
    messages: [
      { role: 'system', content: 'SYSTEM PROMPT' },
      { role: 'user', content: '秘密の文です。' },
    ],
    ...overrides,
  }
}

function upstreamResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function captureOptions(overrides: BridgeOptions = {}): {
  options: BridgeOptions
  logs: string[]
} {
  const logs: string[] = []
  return {
    logs,
    options: {
      log: (line) => logs.push(line),
      now: () => new Date('2026-12-21T00:00:00.000Z'),
      ...overrides,
    },
  }
}

describe('OpenCode bridge bindings and configuration', () => {
  it('accepts only loopback hosts', () => {
    expect(assertLoopbackHost('127.0.0.1')).toBe('127.0.0.1')
    expect(assertLoopbackHost('localhost')).toBe('localhost')
    expect(() => assertLoopbackHost('0.0.0.0')).toThrow(/loopback/)
    expect(() => assertLoopbackHost('::')).toThrow(/loopback/)
    expect(() => assertLoopbackHost('192.168.1.20')).toThrow(/loopback/)
  })

  it('wires BUNKAI_ALLOWED_ORIGINS into CORS preflight and actual requests', async () => {
    const options = bridgeOptionsFromEnv({})
    expect(options.cors?.isAllowedOrigin('http://localhost:4173')).toBe(true)
    expect(options.cors?.isAllowedOrigin('https://app.example')).toBe(false)
    expect(() => bridgeOptionsFromEnv({ BUNKAI_ALLOWED_ORIGINS: 'not a url' })).toThrow(
      /Invalid origin/,
    )

    const fetchImpl = vi.fn<typeof fetch>(async () =>
      upstreamResponse({ choices: [{ message: { content: '{}' } }] }),
    )
    const base = await startBridge(
      bridgeOptionsFromEnv({ BUNKAI_ALLOWED_ORIGINS: 'https://app.example' }, { fetchImpl }),
    )
    const preflight = await fetch(`${base}/go/v1/chat/completions`, {
      method: 'OPTIONS',
      headers: {
        origin: 'https://app.example',
        'access-control-request-method': 'POST',
      },
    })
    expect(preflight.status).toBe(204)
    expect(preflight.headers.get('access-control-allow-origin')).toBe('https://app.example')

    const allowed = await fetch(`${base}/go/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://app.example' },
      body: JSON.stringify(chatBody()),
    })
    expect(allowed.status).toBe(200)
    expect(allowed.headers.get('access-control-allow-origin')).toBe('https://app.example')
    expect(fetchImpl).toHaveBeenCalledTimes(1)

    const blocked = await fetch(`${base}/go/v1/chat/completions`, {
      method: 'OPTIONS',
      headers: {
        origin: 'https://other.example',
        'access-control-request-method': 'POST',
      },
    })
    expect(blocked.status).toBe(403)
    expect(blocked.headers.get('access-control-allow-origin')).toBeNull()

    const blockedActual = await fetch(`${base}/go/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://other.example' },
      body: JSON.stringify(chatBody()),
    })
    expect(blockedActual.status).toBe(403)
    expect(blockedActual.headers.get('access-control-allow-origin')).toBeNull()
    expect(blockedActual.headers.get('x-bunkai-bridge-error')).toBe('origin-not-allowed')
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('wires BUNKAI_ALLOWED_ORIGINS through the standalone CLI options builder', async () => {
    const cli = await import('./index.ts')
    const options = cli.bridgeOptionsForEnv({ BUNKAI_ALLOWED_ORIGINS: 'https://app.example' })
    expect(options.cors?.isAllowedOrigin('https://app.example')).toBe(true)
    expect(options.cors?.isAllowedOrigin('https://other.example')).toBe(false)
    expect(() => cli.bridgeOptionsForEnv({ BUNKAI_ALLOWED_ORIGINS: 'not a url' })).toThrow(
      /Invalid origin/,
    )
  })

  it('parses explicit allowed origins and keeps loopback origins allowed', () => {
    expect(isLoopbackOrigin('http://localhost:4173')).toBe(true)
    expect(isLoopbackOrigin('http://127.0.0.1:8787')).toBe(true)
    expect(isLoopbackOrigin('https://bunkai.example')).toBe(false)

    const configured = parseAllowedOrigins('https://bunkai.example, http://localhost:4173')
    expect(isAllowedBridgeOrigin('https://bunkai.example', configured)).toBe(true)
    expect(isAllowedBridgeOrigin('http://localhost:4173', configured)).toBe(true)
    expect(isAllowedBridgeOrigin('http://127.0.0.1:5173', configured)).toBe(true)
    expect(isAllowedBridgeOrigin('https://evil.example', configured)).toBe(false)
    expect(() => parseAllowedOrigins('not a url')).toThrow(/Invalid origin/)
  })
})

describe('OpenCode bridge routes', () => {
  it('returns health without calling upstream', async () => {
    const fetchImpl = vi.fn<typeof fetch>()
    const { options, logs } = captureOptions({ fetchImpl })
    const base = await startBridge(options)

    const response = await fetch(`${base}/healthz`)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      ok: true,
      version: PROXY_VERSION,
      clientVersion: BUNKAI_CLIENT_VERSION,
      plans: ['go', 'zen'],
    })
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(logs).toHaveLength(1)
    expect(logs[0]).toContain('GET /healthz 200')
  })

  it('forwards Go requests with derived session headers, response and sanitized logs', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      upstreamResponse({ choices: [{ message: { content: '{}' } }] }),
    )
    const { options, logs } = captureOptions({ fetchImpl })
    const base = await startBridge(options)
    const secret = 'oc_sk_test_secret'
    const sentence = '秘密の文です。'
    const body = JSON.stringify(chatBody())
    const requestId = 'req-12345'
    const sessionSeed = `deepseek-v4.1-flash\nSYSTEM PROMPT`
    const expectedSession = `ses_${createHash('sha256').update(sessionSeed).digest('hex')}`

    const response = await fetch(`${base}/go/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${secret}`,
        'user-agent': 'BrowserAgent/1.0',
        'x-evil-header': 'must-not-forward',
        [CLIENT_VERSION_HEADER]: BUNKAI_CLIENT_VERSION,
        [REQUEST_ID_HEADER]: requestId,
        origin: 'http://localhost:4173',
      },
      body,
    })

    expect(response.status).toBe(200)
    expect(response.headers.get('x-bunkai-bridge')).toBe('1')
    expect(await response.json()).toEqual({ choices: [{ message: { content: '{}' } }] })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe(OPENCODE_UPSTREAM.go)
    expect(init?.method).toBe('POST')
    expect(init?.redirect).toBe('error')
    expect(Buffer.from(init?.body as Uint8Array).toString('utf8')).toBe(body)
    const headers = init?.headers as Record<string, string>
    expect(headers.authorization).toBe(`Bearer ${secret}`)
    expect(headers['x-opencode-session']).toBe(expectedSession)
    expect(headers['x-opencode-client']).toBe('bunkai')
    expect(headers['user-agent']).toContain('Bunkai/')
    expect(headers['x-evil-header']).toBeUndefined()
    expect(headers[REQUEST_ID_HEADER]).toBeUndefined()

    expect(logs).toHaveLength(1)
    expect(logs[0]).toContain('POST /go/v1/chat/completions 200')
    expect(logs[0]).toContain('model=deepseek-v4.1-flash')
    expect(logs[0]).toContain(`request=${requestId}`)
    expect(logs[0]).toContain(`client=${BUNKAI_CLIENT_VERSION}`)
    expect(logs[0]).not.toContain('clientMismatch')
    expect(logs[0]).not.toContain(secret)
    expect(logs[0]).not.toContain(sentence)
    expect(logs[0]).not.toContain('SYSTEM PROMPT')
  })

  it('logs a client version mismatch without rejecting the request', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      upstreamResponse({ choices: [{ message: { content: '{}' } }] }),
    )
    const { options, logs } = captureOptions({ fetchImpl })
    const base = await startBridge(options)

    const response = await fetch(`${base}/go/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        [CLIENT_VERSION_HEADER]: '0.1.0',
        [REQUEST_ID_HEADER]: 'req-mismatch',
      },
      body: JSON.stringify(chatBody()),
    })

    expect(response.status).toBe(200)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    expect(logs[0]).toContain('client=0.1.0 clientMismatch=1')
  })

  it('routes Zen requests to the Zen upstream and reuses a stable session id', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      upstreamResponse({ choices: [{ message: { content: '{}' } }] }),
    )
    const { options } = captureOptions({ fetchImpl })
    const base = await startBridge(options)

    for (const requestId of ['req-1', 'req-2']) {
      const response = await fetch(`${base}/zen/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: 'Bearer oc_sk_zen',
          [REQUEST_ID_HEADER]: requestId,
        },
        body: JSON.stringify(chatBody()),
      })
      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toBe('no-store')
    }

    const sessionIds = fetchImpl.mock.calls.map(
      ([, init]) => (init?.headers as Record<string, string>)['x-opencode-session'],
    )
    expect(fetchImpl.mock.calls.map(([url]) => url)).toEqual([
      OPENCODE_UPSTREAM.zen,
      OPENCODE_UPSTREAM.zen,
    ])
    expect(sessionIds[0]).toBe(sessionIds[1])
    expect(sessionIds[0]).toMatch(/^ses_[a-f0-9]{64}$/)
  })

  it('rejects unknown routes, methods, content types, bodies and oversized requests', async () => {
    const fetchImpl = vi.fn<typeof fetch>()
    const { options, logs } = captureOptions({ fetchImpl })
    const base = await startBridge(options)

    expect((await fetch(`${base}/v1/chat/completions`, { method: 'POST' })).status).toBe(404)
    expect((await fetch(`${base}/go/v1/chat/completions`)).status).toBe(405)
    expect((await fetch(`${base}/healthz`, { method: 'POST' })).status).toBe(405)
    expect((await fetch(`${base}/go/v1/other`, { method: 'POST' })).status).toBe(404)

    const wrongType = await fetch(`${base}/go/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: 'hello',
    })
    expect(wrongType.status).toBe(415)

    const invalidJson = await fetch(`${base}/go/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"model":',
    })
    expect(invalidJson.status).toBe(400)
    expect(await invalidJson.json()).toEqual({ error: { code: 'invalid-json' } })

    const invalidBody = await fetch(`${base}/go/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: '', messages: [] }),
    })
    expect(invalidBody.status).toBe(400)

    const oversized = await fetch(`${base}/go/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: 'x'.repeat(MAX_REQUEST_BYTES + 1),
    })
    expect(oversized.status).toBe(413)

    expect(fetchImpl).not.toHaveBeenCalled()
    expect(logs).toHaveLength(8)
  })

  it('rejects malformed chat bodies before calling upstream', async () => {
    const fetchImpl = vi.fn<typeof fetch>()
    const { options } = captureOptions({ fetchImpl })
    const base = await startBridge(options)
    const invalidBodies = [
      { model: 'm', messages: [] },
      { model: 'm' },
      { model: 'm', messages: 'x' },
      { model: 123, messages: [{ role: 'user', content: 'x' }] },
      [],
      null,
    ]

    for (const body of invalidBodies) {
      const response = await fetch(`${base}/go/v1/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
      expect(response.status, JSON.stringify(body)).toBe(400)
      expect(await response.json()).toEqual({ error: { code: 'invalid-request' } })
    }
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('preserves upstream error status without echoing the upstream body', async () => {
    const secretBody = JSON.stringify({ error: { message: 'bad key 秘密の文です。' } })
    const fetchImpl = vi.fn<typeof fetch>(
      async () =>
        new Response(secretBody, {
          status: 429,
          headers: { 'content-type': 'application/json' },
        }),
    )
    const { options, logs } = captureOptions({ fetchImpl })
    const base = await startBridge(options)

    const response = await fetch(`${base}/go/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(chatBody()),
    })
    expect(response.status).toBe(429)
    expect(response.headers.get('x-bunkai-bridge')).toBe('1')
    expect(response.headers.get('x-bunkai-bridge-error')).toBe('upstream-http-error')
    const text = await response.text()
    expect(text).toBe(JSON.stringify({ error: { code: 'upstream-http-error' } }))
    expect(text).not.toContain('秘密の文です。')
    expect(logs).toHaveLength(1)
    expect(logs[0]).toContain(' 429 ')
    expect(logs[0]).not.toContain('bad key')
  })

  it('maps upstream network failures and oversized responses to 502 without detail', async () => {
    const networkFetch = vi.fn<typeof fetch>(async () => {
      throw new TypeError('fetch failed for secret')
    })
    const network = captureOptions({ fetchImpl: networkFetch })
    const networkBase = await startBridge(network.options)

    const networkResponse = await fetch(`${networkBase}/go/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(chatBody()),
    })
    expect(networkResponse.status).toBe(502)
    expect(await networkResponse.json()).toEqual({ error: { code: 'upstream-unreachable' } })
    expect(network.logs[0]).not.toContain('secret')

    const bigFetch = vi.fn<typeof fetch>(
      async () =>
        new Response('x'.repeat(MAX_RESPONSE_BYTES + 1), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    )
    const big = captureOptions({ fetchImpl: bigFetch })
    const bigBase = await startBridge(big.options)
    const bigResponse = await fetch(`${bigBase}/zen/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(chatBody()),
    })
    expect(bigResponse.status).toBe(502)
    expect(await bigResponse.json()).toEqual({ error: { code: 'response-too-large' } })
  })

  it('aborts the upstream request when the browser disconnects', async () => {
    let upstreamSignal: AbortSignal | undefined
    let resolveAborted: (() => void) | undefined
    const aborted = new Promise<void>((resolve) => {
      resolveAborted = resolve
    })
    const fetchImpl = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          upstreamSignal = init?.signal ?? undefined
          upstreamSignal?.addEventListener('abort', () => {
            resolveAborted?.()
            reject(new DOMException('Aborted', 'AbortError'))
          })
        }),
    )
    const { options, logs } = captureOptions({ fetchImpl })
    const base = await startBridge(options)
    const controller = new AbortController()

    const request = fetch(`${base}/go/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(chatBody()),
      signal: controller.signal,
    }).catch(() => undefined)

    while (!upstreamSignal) {
      await new Promise((resolve) => setTimeout(resolve, 5))
    }
    controller.abort()
    await aborted
    await request
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(upstreamSignal?.aborted).toBe(true)
    expect(logs.at(-1)).toContain(' 499 ')
  })

  it('logs 499 when the client disconnects while the upstream response is streaming', async () => {
    let streamController: ReadableStreamDefaultController<Uint8Array> | undefined
    let signal: AbortSignal | undefined
    const fetchImpl = vi.fn<typeof fetch>(async (_url, init) => {
      signal = init?.signal ?? undefined
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          streamController = controller
        },
      })
      signal?.addEventListener('abort', () => {
        streamController?.error(new DOMException('Aborted', 'AbortError'))
      })
      return new Response(body, { status: 200, headers: { 'content-type': 'application/json' } })
    })
    const { options, logs } = captureOptions({ fetchImpl })
    const base = await startBridge(options)
    const controller = new AbortController()

    const request = fetch(`${base}/go/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(chatBody()),
      signal: controller.signal,
    }).catch(() => undefined)

    while (!streamController) {
      await new Promise((resolve) => setTimeout(resolve, 5))
    }
    controller.abort()
    await request
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(signal?.aborted).toBe(true)
    expect(logs.at(-1)).toContain(' 499 ')
  })

  it('keeps model log fields on one line when the model contains newlines', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      upstreamResponse({ choices: [{ message: { content: '{}' } }] }),
    )
    const { options, logs } = captureOptions({ fetchImpl })
    const base = await startBridge(options)
    const response = await fetch(`${base}/go/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(chatBody({ model: 'm\n[bunkai-bridge] forged\r\nline' })),
    })
    expect(response.status).toBe(200)
    expect(logs).toHaveLength(1)
    expect(logs[0]).not.toMatch(/[\r\n]/)
    expect(logs[0]).toContain('model=m?')
  })

  it('rejects a malformed request target without crashing', async () => {
    const { options, logs } = captureOptions()
    const base = await startBridge(options)
    const port = Number(new URL(base).port)
    const response = await new Promise<string>((resolve, reject) => {
      const socket = connect(port, BRIDGE_HOST, () => {
        socket.write(
          'POST http://[ HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Length: 0\r\nConnection: close\r\n\r\n',
        )
      })
      let text = ''
      socket.setEncoding('utf8')
      socket.on('data', (chunk) => {
        text += chunk
      })
      socket.on('end', () => resolve(text))
      socket.on('error', reject)
    })
    expect(response).toMatch(/^HTTP\/1\.1 400/)
    expect(response).toContain('invalid-url')
    expect(logs).toHaveLength(1)
    expect(logs[0]).toContain('POST invalid-url 400')
  })

  it('returns one sanitized log line even when the request id is missing or invalid', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      upstreamResponse({ choices: [{ message: { content: '{}' } }] }),
    )
    const { options, logs } = captureOptions({ fetchImpl })
    const base = await startBridge(options)

    await fetch(`${base}/go/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        [REQUEST_ID_HEADER]: 'bad value',
        [CLIENT_VERSION_HEADER]: 'bad value',
      },
      body: JSON.stringify(chatBody()),
    })
    expect(logs).toHaveLength(1)
    expect(logs[0]).not.toContain('bad value')
    expect(logs[0]).toMatch(/request=[A-Za-z0-9._-]{1,64}/)
  })
})

describe('OpenCode bridge CORS and PNA', () => {
  const allowed = {
    isAllowedOrigin: (origin: string) => isAllowedBridgeOrigin(origin),
  }

  it('answers allowed preflights with CORS and Private Network Access headers', async () => {
    const fetchImpl = vi.fn<typeof fetch>()
    const { options, logs } = captureOptions({ cors: allowed, fetchImpl })
    const base = await startBridge(options)
    const origin = 'http://127.0.0.1:5173'

    const response = await fetch(`${base}/go/v1/chat/completions`, {
      method: 'OPTIONS',
      headers: {
        origin,
        'access-control-request-method': 'POST',
        'access-control-request-private-network': 'true',
      },
    })

    expect(response.status).toBe(204)
    expect(response.headers.get('access-control-allow-origin')).toBe(origin)
    expect(response.headers.get('access-control-allow-private-network')).toBe('true')
    expect(response.headers.get('access-control-expose-headers')).toContain('X-Bunkai-Bridge')
    expect(response.headers.get('access-control-allow-methods')).toContain('POST')
    const allowedHeaders = (response.headers.get('access-control-allow-headers') ?? '')
      .split(',')
      .map((header) => header.trim().toLowerCase())
    expect(allowedHeaders).toEqual(
      expect.arrayContaining([
        'authorization',
        'content-type',
        'x-bunkai-client-version',
        'x-bunkai-request-id',
      ]),
    )
    const preflightExposed = (response.headers.get('access-control-expose-headers') ?? '')
      .split(',')
      .map((header) => header.trim().toLowerCase())
    expect(preflightExposed).toEqual(
      expect.arrayContaining(['x-bunkai-bridge', 'x-bunkai-bridge-error']),
    )
    expect(response.headers.get('access-control-max-age')).toBe('600')
    expect(response.headers.get('vary')).toBe('Origin')
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(logs).toHaveLength(1)
  })

  it('rejects disallowed origins on preflight and actual requests without CORS headers', async () => {
    const fetchImpl = vi.fn<typeof fetch>()
    const { options } = captureOptions({ cors: allowed, fetchImpl })
    const base = await startBridge(options)
    const origin = 'https://evil.example'

    const preflight = await fetch(`${base}/go/v1/chat/completions`, {
      method: 'OPTIONS',
      headers: { origin, 'access-control-request-method': 'POST' },
    })
    expect(preflight.status).toBe(403)
    expect(preflight.headers.get('access-control-allow-origin')).toBeNull()

    const actual = await fetch(`${base}/go/v1/chat/completions`, {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify(chatBody()),
    })
    expect(actual.status).toBe(403)
    expect(actual.headers.get('access-control-allow-origin')).toBeNull()
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('adds actual-response CORS headers for allowed origins and ignores absent origins', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      upstreamResponse({ choices: [{ message: { content: '{}' } }] }),
    )
    const { options } = captureOptions({ cors: allowed, fetchImpl })
    const base = await startBridge(options)
    const origin = 'http://localhost:4173'

    const withOrigin = await fetch(`${base}/zen/v1/chat/completions`, {
      method: 'POST',
      headers: {
        origin,
        'content-type': 'application/json',
        authorization: 'Bearer test',
      },
      body: JSON.stringify(chatBody()),
    })
    expect(withOrigin.status).toBe(200)
    expect(withOrigin.headers.get('access-control-allow-origin')).toBe(origin)
    const exposed = (withOrigin.headers.get('access-control-expose-headers') ?? '')
      .split(',')
      .map((header) => header.trim().toLowerCase())
    expect(exposed).toEqual(expect.arrayContaining(['x-bunkai-bridge', 'x-bunkai-bridge-error']))
    expect(withOrigin.headers.get('vary')).toBe('Origin')

    const withoutOrigin = await fetch(`${base}/healthz`)
    expect(withoutOrigin.status).toBe(200)
    expect(withoutOrigin.headers.get('access-control-allow-origin')).toBeNull()
  })
})

describe('OpenCode bridge handler entry point', () => {
  it('is exported for the Vite middleware', () => {
    expect(typeof handleBridgeRequest).toBe('function')
  })
})

describe('Vite local bridge middleware', () => {
  async function startMiddleware(
    options: { log?: (line: string) => void; fetchImpl?: typeof fetch } = {},
  ): Promise<string> {
    const middleware = createOpenCodeBridgeMiddleware(options)
    const server = createServer((req, res) => {
      middleware(req, res, () => {
        res.statusCode = 404
        res.end('next')
      })
    })
    servers.push(server)
    await new Promise<void>((resolve) => server.listen(0, BRIDGE_HOST, () => resolve()))
    const port = (server.address() as AddressInfo).port
    return `http://${BRIDGE_HOST}:${port}`
  }

  it('classifies loopback addresses', () => {
    expect(isLoopbackAddress('127.0.0.1')).toBe(true)
    expect(isLoopbackAddress('::1')).toBe(true)
    expect(isLoopbackAddress('::ffff:127.0.0.1')).toBe(true)
    expect(isLoopbackAddress('192.168.1.20')).toBe(false)
    expect(isLoopbackAddress(undefined)).toBe(false)
  })

  it('serves health on the /opencode prefix and leaves other paths to Vite', async () => {
    const logs: string[] = []
    const base = await startMiddleware({ log: (line) => logs.push(line) })
    const health = await fetch(`${base}/opencode/healthz`)
    expect(health.status).toBe(200)
    expect(health.headers.get('x-bunkai-bridge')).toBe('1')
    expect(await health.json()).toMatchObject({ ok: true, plans: ['go', 'zen'] })

    const invalidJson = await fetch(`${base}/opencode/go/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{',
    })
    expect(invalidJson.status).toBe(400)
    expect(invalidJson.headers.get('x-bunkai-bridge')).toBe('1')
    expect(invalidJson.headers.get('x-bunkai-bridge-error')).toBe('invalid-json')
    expect(await invalidJson.json()).toEqual({ error: { code: 'invalid-json' } })

    const other = await fetch(`${base}/healthz`)
    expect(other.status).toBe(404)
    expect(await other.text()).toBe('next')
    expect(logs).toHaveLength(2)
    expect(logs[1]).toContain('POST /go/v1/chat/completions 400')
  })

  it('rejects and logs a malformed request target', async () => {
    const logs: string[] = []
    const base = await startMiddleware({ log: (line) => logs.push(line) })
    const port = Number(new URL(base).port)
    const response = await new Promise<string>((resolve, reject) => {
      const socket = connect(port, BRIDGE_HOST, () => {
        socket.write(
          'POST http://[ HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Length: 0\r\nConnection: close\r\n\r\n',
        )
      })
      let text = ''
      socket.setEncoding('utf8')
      socket.on('data', (chunk) => {
        text += chunk
      })
      socket.on('end', () => resolve(text))
      socket.on('error', reject)
    })
    expect(response).toMatch(/^HTTP\/1\.1 400/)
    expect(response).toContain('invalid-url')
    expect(logs).toHaveLength(1)
    expect(logs[0]).toContain('POST invalid-url 400')
  })

  it('forwards a valid chat POST through the real Vite middleware', async () => {
    const logs: string[] = []
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      upstreamResponse({ choices: [{ message: { content: '{}' } }] }),
    )
    const base = await startMiddleware({ log: (line) => logs.push(line), fetchImpl })
    const response = await fetch(`${base}/opencode/go/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: 'Bearer middleware-key',
        'x-bunkai-request-id': 'req-middleware',
        'x-bunkai-client-version': '0.2.0',
      },
      body: JSON.stringify(chatBody()),
    })

    expect(response.status).toBe(200)
    expect(response.headers.get('x-bunkai-bridge')).toBe('1')
    expect(await response.json()).toEqual({ choices: [{ message: { content: '{}' } }] })
    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe(OPENCODE_UPSTREAM.go)
    expect((init?.headers as Record<string, string>).authorization).toBe('Bearer middleware-key')
    expect(logs).toHaveLength(1)
    expect(logs[0]).toContain('POST /go/v1/chat/completions 200')
    expect(logs[0]).not.toContain('middleware-key')
  })

  it('rejects a non-loopback remote address through the local middleware', () => {
    const logs: string[] = []
    const middleware = createOpenCodeBridgeMiddleware({ log: (line) => logs.push(line) })
    let nextCalled = false
    let body = ''
    const headers: Record<string, string> = {}
    const res = {
      writableEnded: false,
      destroyed: false,
      statusCode: 0,
      setHeader(name: string, value: string) {
        headers[name.toLowerCase()] = value
      },
      end(chunk: string) {
        body = chunk
        this.writableEnded = true
      },
    }
    const req = {
      method: 'GET',
      url: '/opencode/healthz',
      headers: { host: '127.0.0.1:4173' },
      socket: { remoteAddress: '192.168.1.20' },
    }

    middleware(req as never, res as never, () => {
      nextCalled = true
    })

    expect(nextCalled).toBe(false)
    expect(res.statusCode).toBe(403)
    expect(headers['x-bunkai-bridge']).toBe('1')
    expect(headers['x-bunkai-bridge-error']).toBe('forbidden-host')
    expect(body).toContain('forbidden-host')
    expect(logs).toHaveLength(1)
  })

  it('rejects foreign origins, scheme mismatches and non-loopback Host headers', async () => {
    const logs: string[] = []
    const base = await startMiddleware({ log: (line) => logs.push(line) })
    const port = Number(new URL(base).port)

    const foreignOrigin = await fetch(`${base}/opencode/healthz`, {
      headers: { origin: 'https://evil.example', 'x-bunkai-request-id': 'req-guard-1' },
    })
    expect(foreignOrigin.status).toBe(403)
    expect(foreignOrigin.headers.get('x-bunkai-bridge')).toBe('1')
    expect(foreignOrigin.headers.get('x-bunkai-bridge-error')).toBe('forbidden-origin')
    expect(await foreignOrigin.json()).toEqual({ error: { code: 'forbidden-origin' } })
    expect(logs.at(-1)).toContain('GET /opencode/healthz 403')
    expect(logs.at(-1)).toContain('request=req-guard-1')

    const schemeMismatch = await fetch(`${base}/opencode/healthz`, {
      headers: { origin: `https://${BRIDGE_HOST}:${port}` },
    })
    expect(schemeMismatch.status).toBe(403)
    expect(schemeMismatch.headers.get('x-bunkai-bridge-error')).toBe('forbidden-origin')
    expect(await schemeMismatch.json()).toEqual({ error: { code: 'forbidden-origin' } })

    const sameOrigin = await fetch(`${base}/opencode/healthz`, {
      headers: { origin: base },
    })
    expect(sameOrigin.status).toBe(200)

    const badHost = await new Promise<{
      status: number
      headers: Record<string, string | string[] | undefined>
      body: string
    }>((resolve, reject) => {
      const req = httpRequest(
        {
          host: BRIDGE_HOST,
          port,
          path: '/opencode/healthz',
          headers: { host: 'evil.example' },
        },
        (res) => {
          let body = ''
          res.setEncoding('utf8')
          res.on('data', (chunk) => {
            body += chunk
          })
          res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body }))
        },
      )
      req.on('error', reject)
      req.end()
    })
    expect(badHost.status).toBe(403)
    expect(badHost.headers['x-bunkai-bridge']).toBe('1')
    expect(badHost.headers['x-bunkai-bridge-error']).toBe('forbidden-host')
    expect(badHost.body).toContain('forbidden-host')
  })
})
