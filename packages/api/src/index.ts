// wafi-react-api - Fastify backend entry point
// Control plane: policies, scopes, revisions, manifest signing, SSE metrics.

import 'dotenv/config'
import Fastify from 'fastify'
import rateLimit from '@fastify/rate-limit'
import { config } from './config.js'
import { registerRoutes } from './routes.js'
import { registerAuth } from './auth.js'
import { registerLoginRoutes } from './login.js'
import { registerSSE } from './sse.js'
import { db, closeDb } from './db.js'
import { initSigningKeys } from './signatures.js'

const app = Fastify({
  logger: {
    level: config.LOG_LEVEL,
    transport: config.NODE_ENV === 'development' ? { target: 'pino-pretty' } : undefined
  }
})

async function start() {
  try {
    // Register plugins
    await app.register(rateLimit, { global: false })
    await registerAuth(app)
    await registerSSE(app)
    await registerRoutes(app)
    await registerLoginRoutes(app)

    // Initialize signing keys
    await initSigningKeys()

    // Health check
    app.get('/healthz', async () => ({ status: 'ok', timestamp: new Date().toISOString() }))
    // Same payload under the API prefix used by the console client.
    app.get('/api/v1/healthz', async () => ({ status: 'ok', timestamp: new Date().toISOString() }))

    // Start server
    await app.listen({ port: config.PORT, host: config.HOST })
    console.log(`🚀 Wafi-React API listening on ${config.HOST}:${config.PORT}`)
  } catch (err) {
    app.log.error(err)
    process.exit(1)
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down...')
  await app.close()
  await closeDb()
  process.exit(0)
})

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down...')
  await app.close()
  await closeDb()
  process.exit(0)
})

start()