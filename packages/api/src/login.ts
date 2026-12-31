// wafi-react-api - Email/password authentication
// scrypt password verification and HS256 JWT issuance (console and CLI).

import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { randomBytes, scrypt as scryptCallback, timingSafeEqual, type ScryptOptions } from 'node:crypto'
import { SignJWT } from 'jose'
import { eq, sql } from 'drizzle-orm'
import { db } from './db.js'
import { users } from './schema.js'
import { config } from './config.js'
import { normalizeWebAuthnCredentials } from './credentials.js'

// ============================================================================
// Password hashing (scrypt, no external dependency)
// ============================================================================

const SCRYPT_MAXMEM = 96 * 1024 * 1024
const SCRYPT_PARAMS = { N: 65536, r: 8, p: 1, maxmem: SCRYPT_MAXMEM } as const
const DUMMY_SALT = Buffer.alloc(16, 0x5a)
const HASH_PREFIX = 'scrypt'
const TOKEN_TTL = '12h'

function scryptAsync(
  password: string,
  salt: Buffer,
  keylen: number,
  options: ScryptOptions
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, keylen, options, (error, derivedKey) => {
      if (error) reject(error)
      else resolve(derivedKey)
    })
  })
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const derived = await scryptAsync(password.normalize('NFKC'), salt, 64, SCRYPT_PARAMS)
  return [
    HASH_PREFIX,
    SCRYPT_PARAMS.N,
    SCRYPT_PARAMS.r,
    SCRYPT_PARAMS.p,
    salt.toString('base64'),
    derived.toString('base64')
  ].join('$')
}

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  if (!stored) return false

  const parts = stored.split('$')
  if (parts.length !== 6 || parts[0] !== HASH_PREFIX) return false

  const [, nRaw, rRaw, pRaw, saltRaw, hashRaw] = parts
  if (!nRaw || !rRaw || !pRaw || !saltRaw || !hashRaw) return false

  const N = Number(nRaw)
  const r = Number(rRaw)
  const p = Number(pRaw)
  if (!Number.isInteger(N) || N < 1024 || N > 1048576 || (N & (N - 1)) !== 0) return false
  if (!Number.isInteger(r) || r < 1 || r > 32) return false
  if (!Number.isInteger(p) || p < 1 || p > 16) return false

  const salt = Buffer.from(saltRaw, 'base64')
  const expected = Buffer.from(hashRaw, 'base64')
  if (salt.length === 0 || expected.length === 0) return false

  const derived = await scryptAsync(password.normalize('NFKC'), salt, expected.length, { N, r, p, maxmem: SCRYPT_MAXMEM })
  return derived.length === expected.length && timingSafeEqual(derived, expected)
}

// ============================================================================
// Route registration
// ============================================================================

const LoginInputSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(1024),
  tenantId: z.string().uuid().optional()
})

export function toPublicUser(user: typeof users.$inferSelect) {
  return {
    id: user.id,
    tenantId: user.tenantId,
    email: user.email,
    name: user.name,
    role: user.role,
    webauthnCredentials: normalizeWebAuthnCredentials(user.webauthnCredentials),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt
  }
}

export async function issueAccessToken(user: typeof users.$inferSelect): Promise<string> {
  return new SignJWT({
    tenant_id: user.tenantId,
    role: user.role,
    email: user.email
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(user.id)
    .setIssuer(config.JWT_ISSUER)
    .setAudience(config.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(TOKEN_TTL)
    .sign(new TextEncoder().encode(config.JWT_SECRET))
}

export async function registerLoginRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/v1/auth/login', {
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '1 minute'
      }
    }
  }, async (request, reply) => {
    const parsed = LoginInputSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Invalid email or password' })
    }

    const { email, password, tenantId } = parsed.data
    const candidates = await db.query.users.findMany({
      where: sql`lower(${users.email}) = ${email.toLowerCase()}`
    })
    const matching = tenantId ? candidates.filter(user => user.tenantId === tenantId) : candidates

    // Same response and a comparable scrypt cost for every failure path.
    if (matching.length !== 1) {
      await scryptAsync(password, DUMMY_SALT, 64, SCRYPT_PARAMS)
      return reply.code(401).send({ error: 'Invalid email or password' })
    }

    const user = matching[0]!
    const valid = await verifyPassword(password, user.passwordHash)
    if (!valid) {
      return reply.code(401).send({ error: 'Invalid email or password' })
    }

    const token = await issueAccessToken(user)
    return { token, user: toPublicUser(user) }
  })

  app.get('/api/v1/auth/me', async (request, reply) => {
    if (!request.user) {
      return reply.code(401).send({ error: 'Authentication required' })
    }

    const user = await db.query.users.findFirst({ where: eq(users.id, request.user.id) })
    if (!user) {
      return reply.code(401).send({ error: 'Authentication required' })
    }

    return { user: toPublicUser(user) }
  })
}
