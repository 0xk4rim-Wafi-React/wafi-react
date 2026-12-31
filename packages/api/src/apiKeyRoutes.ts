// wafi-react-api - API key administration

import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { db } from './db.js'
import { apiKeys, auditEntries } from './schema.js'
import { createApiKey } from './apiKeys.js'

const CreateApiKeyInputSchema = z.object({
  name: z.string().trim().min(1).max(100)
})

function publicApiKey(apiKey: typeof apiKeys.$inferSelect) {
  return {
    id: apiKey.id,
    name: apiKey.name,
    prefix: apiKey.prefix,
    createdAt: apiKey.createdAt,
    lastUsedAt: apiKey.lastUsedAt,
    revokedAt: apiKey.revokedAt
  }
}

export async function registerApiKeyRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/v1/admin/api-keys', { preHandler: [app.requireAdmin()] }, async (request, reply) => {
    const parsed = CreateApiKeyInputSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.code(400).send({ error: 'name is required' })
    }

    const tenantId = request.tenantId!
    const { key, apiKey } = await createApiKey(tenantId, parsed.data.name)

    await db.insert(auditEntries).values({
      tenantId,
      actorId: request.user!.id,
      actorRole: request.user!.role,
      action: 'create_api_key',
      diff: { name: apiKey.name, prefix: apiKey.prefix }
    })

    return reply.code(201).send({ key, apiKey: publicApiKey(apiKey) })
  })

  app.get('/api/v1/admin/api-keys', { preHandler: [app.requireAdmin()] }, async (request) => {
    const tenantId = request.tenantId!
    const keys = await db.query.apiKeys.findMany({
      where: eq(apiKeys.tenantId, tenantId),
      orderBy: desc(apiKeys.createdAt)
    })
    return keys.map(publicApiKey)
  })

  app.delete('/api/v1/admin/api-keys/:id', { preHandler: [app.requireAdmin()] }, async (request, reply) => {
    const tenantId = request.tenantId!
    const params = request.params as { id: string }

    const [revoked] = await db.update(apiKeys)
      .set({ revokedAt: new Date() })
      .where(and(eq(apiKeys.id, params.id), eq(apiKeys.tenantId, tenantId), isNull(apiKeys.revokedAt)))
      .returning()

    if (!revoked) {
      return reply.code(404).send({ error: 'API key not found' })
    }

    await db.insert(auditEntries).values({
      tenantId,
      actorId: request.user!.id,
      actorRole: request.user!.role,
      action: 'revoke_api_key',
      diff: { id: revoked.id, prefix: revoked.prefix }
    })

    return { success: true, apiKey: publicApiKey(revoked) }
  })
}
