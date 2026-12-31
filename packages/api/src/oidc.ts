// wafi-react-api - OIDC authorization code exchange
// The console performs the PKCE redirect, the API exchanges the code and
// verifies the ID token before issuing a local access token.

import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { sql } from 'drizzle-orm'
import { db } from './db.js'
import { users } from './schema.js'
import { config } from './config.js'
import { getOIDCDiscovery, verifyOIDCIdToken } from './auth.js'
import { issueAccessToken, toPublicUser } from './login.js'

const ExchangeInputSchema = z.object({
  code: z.string().min(1).max(4096),
  codeVerifier: z.string().min(43).max(128),
  redirectUri: z.string().url(),
  nonce: z.string().min(16).max(256)
})

function callbackUrl(): string {
  if (config.OIDC_REDIRECT_URI) return config.OIDC_REDIRECT_URI
  if (config.CORS_ORIGIN !== '*') return `${config.CORS_ORIGIN.replace(/\/$/, '')}/oidc/callback`
  return 'http://localhost:5173/oidc/callback'
}

interface TokenResponse {
  id_token?: string
  access_token?: string
  token_type?: string
}

export async function registerOidcRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/auth/oidc/config', async () => {
    const discovery = await getOIDCDiscovery()
    if (!discovery || !config.OIDC_CLIENT_ID || !discovery.authorization_endpoint) {
      return { enabled: false }
    }

    return {
      enabled: true,
      authorizationEndpoint: discovery.authorization_endpoint,
      clientId: config.OIDC_CLIENT_ID,
      scopes: config.OIDC_SCOPES,
      redirectUri: callbackUrl()
    }
  })

  app.post('/api/v1/auth/oidc/exchange', {
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } }
  }, async (request, reply) => {
    const parsed = ExchangeInputSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Invalid OIDC exchange payload' })
    }

    const discovery = await getOIDCDiscovery()
    if (!discovery || !config.OIDC_CLIENT_ID || !discovery.token_endpoint) {
      return reply.code(503).send({ error: 'OIDC is not configured' })
    }

    if (parsed.data.redirectUri !== callbackUrl()) {
      return reply.code(400).send({ error: 'Redirect URI mismatch' })
    }

    const form = new URLSearchParams({
      grant_type: 'authorization_code',
      code: parsed.data.code,
      redirect_uri: parsed.data.redirectUri,
      client_id: config.OIDC_CLIENT_ID,
      code_verifier: parsed.data.codeVerifier
    })
    if (config.OIDC_CLIENT_SECRET) form.set('client_secret', config.OIDC_CLIENT_SECRET)

    const tokenResponse = await fetch(discovery.token_endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: form
    }).catch(() => null)

    if (!tokenResponse || !tokenResponse.ok) {
      return reply.code(401).send({ error: 'OIDC code exchange failed' })
    }

    const tokens = await tokenResponse.json() as TokenResponse
    if (!tokens.id_token) {
      return reply.code(401).send({ error: 'OIDC provider did not return an ID token' })
    }

    const payload = await verifyOIDCIdToken(tokens.id_token, parsed.data.nonce)
    if (!payload || typeof payload.email !== 'string') {
      return reply.code(401).send({ error: 'Invalid OIDC identity' })
    }

    const email = payload.email.toLowerCase()
    const user = await db.query.users.findFirst({
      where: sql`lower(${users.email}) = ${email}`
    })
    if (!user) {
      return reply.code(401).send({ error: 'No local account for this identity' })
    }

    const token = await issueAccessToken(user)
    return { token, user: toPublicUser(user) }
  })
}
