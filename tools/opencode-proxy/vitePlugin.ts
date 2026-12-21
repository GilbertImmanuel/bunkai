import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { BUNKAI_CLIENT_VERSION } from '../../src/lib/ai/bridgeProtocol.ts'
import { handleBridgeRequest, PROXY_VERSION } from './core.ts'

const BRIDGE_PREFIX = '/opencode'
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])
const LOOPBACK_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

type Middleware = (req: IncomingMessage, res: ServerResponse, next: () => void) => void

function headerText(req: IncomingMessage, name: string): string {
  const value = req.headers[name.toLowerCase()]
  if (Array.isArray(value)) return value[0] ?? ''
  return typeof value === 'string' ? value : ''
}

function hostnameOf(hostHeader: string): string | undefined {
  try {
    return new URL(`http://${hostHeader}`).hostname.toLowerCase()
  } catch {
    return undefined
  }
}

export function isLoopbackAddress(address: string | undefined): boolean {
  return Boolean(address && LOOPBACK_ADDRESSES.has(address))
}

function isLoopbackRemote(req: IncomingMessage): boolean {
  return isLoopbackAddress(req.socket.remoteAddress)
}

function isSameOrigin(req: IncomingMessage, origin: string, hostHeader: string): boolean {
  try {
    const originUrl = new URL(origin)
    const protocol = (req.socket as { encrypted?: boolean }).encrypted ? 'https:' : 'http:'
    const expected = new URL(`${protocol}//${hostHeader}`)
    return originUrl.origin === expected.origin
  } catch {
    return false
  }
}

function reject(res: ServerResponse, status: number, code: string): void {
  if (res.writableEnded || res.destroyed) return
  const body = JSON.stringify({ error: { code } })
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('content-length', String(Buffer.byteLength(body)))
  res.setHeader('x-bunkai-bridge', '1')
  res.setHeader('x-bunkai-bridge-error', code)
  res.end(body)
}

export function createOpenCodeBridgeMiddleware(): Middleware {
  return (req, res, next) => {
    const rawUrl = req.url ?? '/'
    let url: URL
    try {
      url = new URL(rawUrl, 'http://localhost')
    } catch {
      next()
      return
    }
    if (url.pathname !== BRIDGE_PREFIX && !url.pathname.startsWith(`${BRIDGE_PREFIX}/`)) {
      next()
      return
    }

    const hostHeader = headerText(req, 'host')
    const hostname = hostnameOf(hostHeader)
    if (!isLoopbackRemote(req) || !hostname || !LOOPBACK_HOSTS.has(hostname)) {
      reject(res, 403, 'forbidden-host')
      return
    }

    const origin = headerText(req, 'origin')
    if (origin && !isSameOrigin(req, origin, hostHeader)) {
      reject(res, 403, 'forbidden-origin')
      return
    }

    const pathname = url.pathname.slice(BRIDGE_PREFIX.length) || '/'
    void handleBridgeRequest(req, res, pathname, {
      expectedClientVersion: BUNKAI_CLIENT_VERSION,
      proxyVersion: PROXY_VERSION,
      log: (line) => console.log(line),
    }).catch(() => {
      reject(res, 500, 'bridge-error')
    })
  }
}

/**
 * Mounts the built-in OpenCode bridge on the local app server. Only loaded for
 * the app profile; the keyless preview config never imports this plugin.
 */
export function openCodeBridgePlugin(): Plugin {
  return {
    name: 'bunkai-opencode-bridge',
    configureServer(server) {
      server.middlewares.use(createOpenCodeBridgeMiddleware())
    },
    configurePreviewServer(server) {
      server.middlewares.use(createOpenCodeBridgeMiddleware())
    },
  }
}
