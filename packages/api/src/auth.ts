// wafi-react-api - Authentication & Authorization
// OIDC PKCE + JWT, RBAC 4 roles, WebAuthn for rollback.

import { FastifyInstance } from 'fastify'
import { config } from './config.js'
import { db } from './db.js'
import { users, tenants } from './schema.js'
import { eq } from 'drizzle-orm'
import { createRemoteJWKSet, jwtVerify, JWTPayload } from 'jose'

// ============================================================================
// Types
// ============================================================================

export interface AuthUser {
  readonly id: string
  readonly tenantId: string
  readonly email: string
  readonly name: string
  readonly role: 'viewer' | 'operator' | 'approver' | 'admin'
  readonly webauthnCredentials: Array<{ id: string; publicKey: string; counter: number }>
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
  }
}

// ============================================================================
// JWKS for OIDC verification
// ============================================================================

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null

function getJWKS() {
  if (!jwks && config.OIDC_DISCOVERY_URL) {
    jwks = createRemoteJWKSet(new URL(`${config.OIDC_DISCOVERY_URL}/.well-known/jwks.json`))
  }
  return jwks
}

// ============================================================================
// JWT verification
// ============================================================================

async function verifyToken(token: string): Promise<TokenPayload | null> {
  try {
    // Try OIDC JWKS first
    if (getJWKS()) {
      const { payload } = await jwtVerify(token, getJWKS()!, {
        issuer: config.OIDC_DISCOVERY_URL,
        audience: config.OIDC_CLIENT_ID
      })
      return payload as unknown as TokenPayload
    }

    // Fallback to HS256 (development only)
    const { payload } = await jwtVerify(token, new TextEncoder().encode(config.JWT_SECRET), {
      issuer: config.JWT_ISSUER,
      audience: config.JWT_AUDIENCE
    })
    return payload as unknown as TokenPayload
  } catch {
    return null
  }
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
      webauthnCredentials: user.webauthnCredentials
    }
    request.tenantId = user.tenantId
  })

  // Role guards
  app.decorate('requireRole', (...roles: AuthUser['role'][]) => {
    return async (request: any) => {
      if (!request.user) {
        throw new Error('Authentication required') // Simplified - use proper error in production
      }
      // Admin is the top role and satisfies every role guard.
      if (request.user.role === 'admin') return
      if (!roles.includes(request.user.role)) {
        throw new Error(`Requires one of: ${roles.join(', ')}`)
      }
    }
  })

  app.decorate('requireApprover', () => {
    return app.requireRole('approver', 'admin')
  })

  app.decorate('requireAdmin', () => {
    return app.requireRole('admin')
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