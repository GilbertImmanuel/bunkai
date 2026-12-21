#!/usr/bin/env bun
import {
  assertLoopbackHost,
  BRIDGE_HOST,
  BRIDGE_PORT,
  createBridgeServer,
  isAllowedBridgeOrigin,
  parseAllowedOrigins,
  PROXY_VERSION,
} from './core.ts'
import { BUNKAI_CLIENT_VERSION } from '../../src/lib/ai/bridgeProtocol.ts'

function main(): void {
  assertLoopbackHost(BRIDGE_HOST)

  let configuredOrigins: Set<string>
  try {
    configuredOrigins = parseAllowedOrigins(process.env.BUNKAI_ALLOWED_ORIGINS)
  } catch (error) {
    console.error(
      `[bunkai-bridge] ${error instanceof Error ? error.message : 'Invalid origin configuration.'}`,
    )
    process.exitCode = 1
    return
  }

  const server = createBridgeServer({
    cors: {
      isAllowedOrigin: (origin) => isAllowedBridgeOrigin(origin, configuredOrigins),
    },
    log: (line) => console.log(line),
  })

  server.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code === 'EADDRINUSE') {
      console.error(
        `[bunkai-bridge] Port ${BRIDGE_PORT} on ${BRIDGE_HOST} is already in use. Stop the other process and try again.`,
      )
    } else {
      console.error('[bunkai-bridge] Could not start the local OpenCode bridge.')
    }
    process.exitCode = 1
  })

  server.listen(BRIDGE_PORT, BRIDGE_HOST, () => {
    console.log(
      `[bunkai-bridge] ${PROXY_VERSION} listening on http://${BRIDGE_HOST}:${BRIDGE_PORT} (expected client ${BUNKAI_CLIENT_VERSION})`,
    )
    console.log(`[bunkai-bridge] Go: http://${BRIDGE_HOST}:${BRIDGE_PORT}/go/v1`)
    console.log(`[bunkai-bridge] Zen: http://${BRIDGE_HOST}:${BRIDGE_PORT}/zen/v1`)
    console.log(`[bunkai-bridge] Health: http://${BRIDGE_HOST}:${BRIDGE_PORT}/healthz`)
    console.log('[bunkai-bridge] Press Ctrl+C to stop.')
  })

  let shuttingDown = false
  const shutdown = (): void => {
    if (shuttingDown) {
      server.closeAllConnections?.()
      process.exit(0)
    }
    shuttingDown = true
    console.log('[bunkai-bridge] shutting down')
    const force = setTimeout(() => {
      server.closeAllConnections?.()
      process.exit(0)
    }, 3_000)
    force.unref?.()
    server.close(() => {
      clearTimeout(force)
      process.exit(0)
    })
    server.closeIdleConnections?.()
  }

  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, shutdown)
  }
}

main()
