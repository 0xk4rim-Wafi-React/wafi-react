// wafi-react-api - Authentication & Authorization
// OIDC PKCE + JWT, RBAC 4 roles, WebAuthn for rollback.

import { FastifyInstance } from 'fastify'
import { config } from './config.js'
import { db } from './db.js'
import { users, tenants } from './schema.js'
import { eq } from 'drizzle-orm'
import { createRemoteJWKSet, jwtVerify, JWTPayload } from 'jose'
import { normalizeWebAuthnCredentials } from './credentials.js'

// ============================================================================
// Types
// ============================================================================

export interface AuthUser {
  readonly id: string
  readonly tenantId: string
  readonly email: string
  readonly name: string
  readonly role: 'viewer' | 'operator' | 'approver' | 'admin'
  readonly webauthnCredentials: Array<{ id: string; publicKey: string; counter: number; transports?: string[] }>
}

export interface TokenPayload extends JWTPayload {
  readonly sub: string
  readonly tenant_id: string
  readonly role: string
  readonly email: string
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthUser
    tenantId?: string
  }

  interface FastifyInstance {
    requireRole: (...roles: AuthUser['role'][]) => (request: any) => Promise<void>
    requireApprover: () => (request: any) => Promise<void>
    requireAdmin: () => (request: any) => Promise<void>
    requireAuth: () => (request: any) => Promise<void>
  }
}

// ============================================================================
// OIDC discovery and JWT verification
// ============================================================================

export interface OIDCDiscovery {
  issuer: string
  jwks_uri: string
  authorization_endpoint?: string
  token_endpoint?: string
}

let discoveryPromise: Promise<OIDCDiscovery | null> | null = null
let remoteJwks: ReturnType<typeof createRemoteJWKSet> | null = null
let remoteJwksUri = ''

async function getDiscovery(): Promise<OIDCDiscovery | null> {
  if (!config.OIDC_DISCOVERY_URL) return null
  if (!discoveryPromise) {
    discoveryPromise = fetch(`${config.OIDC_DISCOVERY_URL.replace(/\/$/, '')}/.well-known/openid-configuration`)
      .then(response => {
        if (!response.ok) throw new Error(`OIDC discovery failed: ${response.status}`)
        return response.json() as Promise<OIDCDiscovery>
      })
      .catch(() => null)
  }
  return discoveryPromise
}

async function verifyOIDCToken(token: string): Promise<TokenPayload | null> {
  const discovery = await getDiscovery()
  if (!discovery) return null

  if (!remoteJwks || remoteJwksUri !== discovery.jwks_uri) {
    remoteJwks = createRemoteJWKSet(new URL(discovery.jwks_uri))
    remoteJwksUri = discovery.jwks_uri
  }

  try {
    const { payload } = await jwtVerify(token, remoteJwks, {
      issuer: discovery.issuer,
      audience: config.OIDC_CLIENT_ID
    })
    return payload as unknown as TokenPayload
  } catch {
    return null
  }
}

async function verifyLocalToken(token: string): Promise<TokenPayload | null> {
  const secrets = [config.JWT_SECRET, config.JWT_SECRET_PREVIOUS].filter((value): value is string => Boolean(value))
  for (const secret of secrets) {
    try {
      const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
        issuer: config.JWT_ISSUER,
        audience: config.JWT_AUDIENCE
      })
      return payload as unknown as TokenPayload
    } catch {
      // Try the previous secret during rotation.
    }
  }
  return null
}

export async function getOIDCDiscovery(): Promise<OIDCDiscovery | null> {
  return getDiscovery()
}

export async function verifyOIDCIdToken(token: string, nonce?: string): Promise<TokenPayload | null> {
  const payload = await verifyOIDCToken(token)
  if (!payload) return null
  if (nonce && payload.nonce !== nonce) return null
  return payload
}

async function verifyToken(token: string): Promise<TokenPayload | null> {
  if (config.OIDC_DISCOVERY_URL) {
    const oidc = await verifyOIDCToken(token)
    if (oidc) return oidc
  }
  return verifyLocalToken(token)
}

function httpError(statusCode: number, message: string): Error {
  const error = new Error(message) as Error & { statusCode: number }
  error.statusCode = statusCode
  return error
}

// ============================================================================
// Fastify auth plugin
// ============================================================================

export async function registerAuth(app: FastifyInstance) {
  // JWT decorator
  app.decorateRequest('user', null)
  app.decorateRequest('tenantId', null)

  // Pre-handler for protected routes
  app.addHook('preHandler', async (request) => {
    const authHeader = request.headers.authorization
    if (!authHeader?.startsWith('Bearer ')) return

    const token = authHeader.slice(7)
    const payload = await verifyToken(token)
    if (!payload) return

    // Fetch user from DB
    const user = await db.query.users.findFirst({
      where: eq(users.id, payload.sub)
    })

    if (!user) return

    request.user = {
      id: user.id,
      tenantId: user.tenantId,
      email: user.email,
      name: user.name,
      role: user.role,
      webauthnCredentials: normalizeWebAuthnCredentials(user.webauthnCredentials)
    }
    request.tenantId = user.tenantId
  })

  // Role guards
  app.decorate('requireRole', (...roles: AuthUser['role'][]) => {
    return async (request: any) => {
      if (!request.user) {
        throw httpError(401, 'Authentication required')
      }
      // Admin is the top role and satisfies every role guard.
      if (request.user.role === 'admin') return
      if (!roles.includes(request.user.role)) {
        throw httpError(403, `Requires one of: ${roles.join(', ')}`)
      }
    }
  })

  app.decorate('requireApprover', () => {
    return app.requireRole('approver', 'admin')
  })

  app.decorate('requireAdmin', () => {
    return app.requireRole('admin')
  })

  app.decorate('requireAuth', () => {
    return async (request: any) => {
      if (!request.user) throw httpError(401, 'Authentication required')
    }
  })
}

// ============================================================================
// WebAuthn helpers (for rollback double-confirmation)
// ============================================================================

export interface WebAuthnCredential {
  readonly id: string
  readonly publicKey: string
  readonly counter: number
}

export async function verifyWebAuthnAssertion(
  credentialId: string,
  assertion: any, // PublicKeyCredential
  expectedChallenge: string,
  expectedOrigin: string,
  expectedRpId: string
): Promise<{ verified: boolean; counter: number }> {
  // In production, use @simplewebauthn/server or similar
  // This is a placeholder for the interface
  return { verified: false, counter: 0 }
}

export function generateWebAuthnChallenge(): string {
  const array = new Uint8Array(32)
  crypto.getRandomValues(array)
  return Array.from(array).map(b => b.toString(16).padStart(2, '0')).join('')
}

// ============================================================================
// Tenant context helpers
// ============================================================================

export function getTenantId(request: any): string {
  if (!request.tenantId) {
    throw new Error('Tenant context not available')
  }
  return request.tenantId
}

export function assertSameTenant(request: any, resourceTenantId: string): void {
  if (request.tenantId !== resourceTenantId) {
    throw new Error('Cross-tenant access denied')
  }
}