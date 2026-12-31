// wafi-react-api - Fastify backend entry point
// Control plane: policies, scopes, revisions, manifest signing, SSE metrics.

import 'dotenv/config'
import Fastify from 'fastify'
import { ZodError } from 'zod'
import rateLimit from '@fastify/rate-limit'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import { config } from './config.js'
import { registerRoutes } from './routes.js'
import { registerAuth } from './auth.js'
import { registerLoginRoutes } from './login.js'
import { registerApiKeyRoutes } from './apiKeyRoutes.js'
import { registerSigningKeyRoutes } from './signingKeyRoutes.js'
import { registerOidcRoutes } from './oidc.js'
import { registerWebAuthnRoutes } from './webauthn.js'
import { registerSSE } from './sse.js'
import { db, closeDb } from './db.js'
import { initSigningKeys } from './signatures.js'

const app = Fastify({
  logger: {
    level: config.LOG_LEVEL,
    transport: config.NODE_ENV === 'development' ? { target: 'pino-pretty' } : undefined
  }
})

app.setErrorHandler((error, request, reply) => {
  if (error instanceof ZodError) {
    return reply.code(400).send({
      error: 'Invalid request',
      issues: error.issues.map(issue => ({ path: issue.path.join('.'), message: issue.message }))
    })
  }
  const statusCode = (error as Error & { statusCode?: number }).statusCode
  if (typeof statusCode === 'number') {
    return reply.code(statusCode).send({ error: error.message })
  }
  request.log.error(error)
  return reply.code(500).send({ error: 'Internal server error' })
})

function tagForUrl(url: string): string {
  if (url.startsWith('/api/v1/auth')) return 'Auth'
  if (url.startsWith('/api/v1/policies')) return 'Policies'
  if (url.startsWith('/api/v1/allowlist') || url.startsWith('/api/v1/agents/allowlist')) return 'Allowlist'
  if (url.startsWith('/api/v1/audit')) return 'Audit'
  if (url.startsWith('/api/v1/manifest') || url.startsWith('/api/v1/revisions')) return 'Manifests'
  if (url.startsWith('/api/v1/agents') || url.startsWith('/api/v1/metrics') || url.startsWith('/api/v1/alerts')) return 'Agents'
  if (url.startsWith('/api/v1/admin')) return 'Admin'
  if (url.startsWith('/.well-known')) return 'Keys'
  return 'System'
}

async function start() {
  try {
    // OpenAPI is registered before the routes so every handler is captured.
    await app.register(swagger, {
      openapi: {
        openapi: '3.0.3',
        info: {
          title: 'Wafi-React API',
          version: '0.0.0',
          description: 'Iron Dome DNS firewall control plane: policies, signed manifests, allowlist, audit and agents.'
        },
        servers: [{ url: config.API_BASE_URL }],
        tags: [
          { name: 'Auth', description: 'Login, session and OIDC' },
          { name: 'Policies', description: 'Policy lifecycle' },
          { name: 'Allowlist', description: 'Survival allowlist' },
          { name: 'Manifests', description: 'Signed manifests and revisions' },
          { name: 'Audit', description: 'Audit trail' },
          { name: 'Agents', description: 'Edge agents, metrics and SSE' },
          { name: 'Admin', description: 'Signing keys and API keys' },
          { name: 'Keys', description: 'Public JWKS' },
          { name: 'System', description: 'Health and infrastructure' }
        ],
        components: {
          securitySchemes: {
            bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
            apiKey: { type: 'apiKey', in: 'header', name: 'X-API-Key' }
          }
        }
      },
      transform: ({ schema, url }: any) => ({
        url,
        schema: {
          ...schema,
          tags: schema?.tags?.length ? schema.tags : [tagForUrl(url)],
          summary: schema?.summary ?? `${url}`
        }
      })
    })

    // Register plugins
    await app.register(rateLimit, { global: false })
    await registerAuth(app)
    await registerSSE(app)
    await registerRoutes(app)
    await registerLoginRoutes(app)
    await registerApiKeyRoutes(app)
    await registerSigningKeyRoutes(app)
    await registerOidcRoutes(app)
    await registerWebAuthnRoutes(app)

    // Initialize signing keys
    await initSigningKeys()

    // Health check
    app.get('/healthz', async () => ({ status: 'ok', timestamp: new Date().toISOString() }))
    // Same payload under the API prefix used by the console client.
    app.get('/api/v1/healthz', async () => ({ status: 'ok', timestamp: new Date().toISOString() }))

    await app.register(swaggerUi, {
      routePrefix: '/docs',
      uiConfig: { docExpansion: 'list', deepLinking: true }
    })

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