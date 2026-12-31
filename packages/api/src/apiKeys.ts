// wafi-react-api - Agent API keys
// High-entropy keys are shown once and stored as SHA-256 hashes.

import { createHash, randomBytes } from 'node:crypto'
import type { FastifyReply, FastifyRequest } from 'fastify'
import { and, eq, isNull } from 'drizzle-orm'
import { db } from './db.js'
import { apiKeys } from './schema.js'

declare module 'fastify' {
  interface FastifyRequest {
    apiKeyId?: string
  }
}

export function generateApiKey(): string {
  return `wafi_live_${randomBytes(32).toString('base64url')}`
}

export function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex')
}

export function apiKeyPrefix(key: string): string {
  return key.slice(0, 16)
}

export async function createApiKey(tenantId: string, name: string) {
  const key = generateApiKey()
  const [apiKey] = await db.insert(apiKeys).values({
    tenantId,
    name,
    prefix: apiKeyPrefix(key),
    keyHash: hashApiKey(key)
  }).returning()

  if (!apiKey) throw new Error('Failed to create API key')
  return { key, apiKey }
}

export async function findActiveApiKey(key: string) {
  return db.query.apiKeys.findFirst({
    where: and(eq(apiKeys.keyHash, hashApiKey(key)), isNull(apiKeys.revokedAt))
  })
}

export async function requireAgent(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const header = request.headers['x-api-key']
  const authorization = request.headers.authorization
  const raw = (Array.isArray(header) ? header[0] : header) ||
    (authorization?.startsWith('Bearer wafi_live_') ? authorization.slice(7) : undefined)

  if (!raw) {
    reply.code(401).send({ error: 'API key required' })
    return
  }

  const apiKey = await findActiveApiKey(raw)
  if (!apiKey) {
    reply.code(401).send({ error: 'Invalid API key' })
    return
  }

  request.tenantId = apiKey.tenantId
  request.apiKeyId = apiKey.id
  void db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.id, apiKey.id)).catch(() => {})
}
