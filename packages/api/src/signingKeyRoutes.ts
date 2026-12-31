// wafi-react-api - Signing key administration

import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { desc } from 'drizzle-orm'
import { db } from './db.js'
import { auditEntries, signingKeys } from './schema.js'
import { rotateSigningKey } from './signatures.js'

const RotateInputSchema = z.object({
  kid: z.string().trim().min(1).max(64)
})

export async function registerSigningKeyRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/admin/keys', { preHandler: [app.requireAdmin()] }, async () => {
    const keys = await db.query.signingKeys.findMany({
      orderBy: desc(signingKeys.createdAt)
    })
    return keys.map(key => ({
      kid: key.kid,
      isActive: key.isActive,
      createdAt: key.createdAt,
      revokedAt: key.revokedAt
    }))
  })

  app.post('/api/v1/admin/keys/rotate', { preHandler: [app.requireAdmin()] }, async (request, reply) => {
    const parsed = RotateInputSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.code(400).send({ error: 'kid is required' })
    }

    try {
      await rotateSigningKey(parsed.data.kid)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Rotation failed'
      return reply.code(409).send({ error: message })
    }

    await db.insert(auditEntries).values({
      tenantId: request.tenantId!,
      actorId: request.user!.id,
      actorRole: request.user!.role,
      action: 'rotate_signing_key',
      diff: { kid: parsed.data.kid }
    })

    return { kid: parsed.data.kid, active: true }
  })
}
