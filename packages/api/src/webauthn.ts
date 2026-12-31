// wafi-react-api - WebAuthn registration and authentication
// Hardware assertions gate the rollback path.

import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import { and, desc, eq } from 'drizzle-orm'
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse
} from '@simplewebauthn/server'
import { SignJWT } from 'jose'
import { db } from './db.js'
import { auditEntries, users, webauthnChallenges } from './schema.js'
import { config } from './config.js'
import { normalizeWebAuthnCredentials } from './credentials.js'

const ChallengeInputSchema = z.object({ response: z.any() })
const CHALLENGE_TTL_MS = 5 * 60 * 1000

async function storeChallenge(userId: string, type: 'registration' | 'authentication', challenge: string) {
  await db.delete(webauthnChallenges).where(and(
    eq(webauthnChallenges.userId, userId),
    eq(webauthnChallenges.type, type)
  ))
  await db.insert(webauthnChallenges).values({
    userId,
    type,
    challenge,
    expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS)
  })
}

async function takeChallenge(userId: string, type: 'registration' | 'authentication') {
  const row = await db.query.webauthnChallenges.findFirst({
    where: and(eq(webauthnChallenges.userId, userId), eq(webauthnChallenges.type, type)),
    orderBy: desc(webauthnChallenges.createdAt)
  })
  if (!row) return null
  await db.delete(webauthnChallenges).where(eq(webauthnChallenges.id, row.id))
  if (row.expiresAt.getTime() < Date.now()) return null
  return row
}

export async function registerWebAuthnRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/v1/auth/webauthn/register/options', { preHandler: [app.requireAuth()] }, async (request) => {
    const user = request.user!
    const options = await generateRegistrationOptions({
      rpName: config.WEBAUTHN_RP_NAME,
      rpID: config.WEBAUTHN_RP_ID,
      userID: new TextEncoder().encode(user.id),
      userName: user.email,
      userDisplayName: user.name,
      attestationType: 'none',
      excludeCredentials: normalizeWebAuthnCredentials(user.webauthnCredentials).map(credential => ({
        id: credential.id,
        transports: credential.transports as any
      })),
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'required'
      }
    })

    await storeChallenge(user.id, 'registration', options.challenge)
    return options
  })

  app.post('/api/v1/auth/webauthn/register/verify', { preHandler: [app.requireAuth()] }, async (request, reply) => {
    const parsed = ChallengeInputSchema.safeParse(request.body)
    if (!parsed.success) return reply.code(400).send({ error: 'response is required' })

    const user = request.user!
    const challenge = await takeChallenge(user.id, 'registration')
    if (!challenge) return reply.code(400).send({ error: 'Challenge expired or missing' })

    let verification
    try {
      verification = await verifyRegistrationResponse({
        response: parsed.data.response,
        expectedChallenge: challenge.challenge,
        expectedOrigin: config.WEBAUTHN_ORIGIN,
        expectedRPID: config.WEBAUTHN_RP_ID,
        requireUserVerification: true
      })
    } catch (error) {
      return reply.code(400).send({ error: error instanceof Error ? error.message : 'Registration failed' })
    }

    if (!verification.verified) return reply.code(400).send({ error: 'Registration not verified' })

    const credential = verification.registrationInfo.credential
    const row = await db.query.users.findFirst({ where: eq(users.id, user.id) })
    if (!row) return reply.code(404).send({ error: 'User not found' })

    const credentials = normalizeWebAuthnCredentials(row.webauthnCredentials).filter(entry => entry.id !== credential.id)
    credentials.push({
      id: credential.id,
      publicKey: Buffer.from(credential.publicKey).toString('base64url'),
      counter: credential.counter,
      transports: credential.transports as string[] | undefined
    })

    await db.update(users).set({ webauthnCredentials: credentials, updatedAt: new Date() }).where(eq(users.id, user.id))
    await db.insert(auditEntries).values({
      tenantId: user.tenantId,
      actorId: user.id,
      actorRole: user.role,
      action: 'webauthn_register',
      diff: { credentialId: credential.id, deviceType: verification.registrationInfo.credentialDeviceType }
    })

    return { verified: true, credentialId: credential.id }
  })

  app.post('/api/v1/auth/webauthn/authenticate/options', { preHandler: [app.requireAuth()] }, async (request, reply) => {
    const user = request.user!
    const registered = normalizeWebAuthnCredentials(user.webauthnCredentials)
    if (registered.length === 0) {
      return reply.code(400).send({ error: 'No WebAuthn credential registered' })
    }

    const options = await generateAuthenticationOptions({
      rpID: config.WEBAUTHN_RP_ID,
      allowCredentials: registered.map(credential => ({
        id: credential.id,
        transports: credential.transports as any
      })),
      userVerification: 'required'
    })

    await storeChallenge(user.id, 'authentication', options.challenge)
    return options
  })

  app.post('/api/v1/auth/webauthn/authenticate/verify', { preHandler: [app.requireAuth()] }, async (request, reply) => {
    const parsed = ChallengeInputSchema.safeParse(request.body)
    if (!parsed.success) return reply.code(400).send({ error: 'response is required' })

    const user = request.user!
    const challenge = await takeChallenge(user.id, 'authentication')
    if (!challenge) return reply.code(400).send({ error: 'Challenge expired or missing' })

    const response = parsed.data.response
    const stored = normalizeWebAuthnCredentials(user.webauthnCredentials).find(credential => credential.id === response?.id)
    if (!stored) return reply.code(401).send({ error: 'Unknown credential' })

    let verification
    try {
      verification = await verifyAuthenticationResponse({
        response,
        expectedChallenge: challenge.challenge,
        expectedOrigin: config.WEBAUTHN_ORIGIN,
        expectedRPID: config.WEBAUTHN_RP_ID,
        credential: {
          id: stored.id,
          publicKey: Buffer.from(stored.publicKey, 'base64url'),
          counter: stored.counter,
          transports: stored.transports as any
        },
        requireUserVerification: true
      })
    } catch (error) {
      return reply.code(401).send({ error: error instanceof Error ? error.message : 'Authentication failed' })
    }

    if (!verification.verified) return reply.code(401).send({ error: 'Authentication not verified' })

    const row = await db.query.users.findFirst({ where: eq(users.id, user.id) })
    if (!row) return reply.code(404).send({ error: 'User not found' })
    const credentials = normalizeWebAuthnCredentials(row.webauthnCredentials).map(credential =>
      credential.id === stored.id ? { ...credential, counter: verification.authenticationInfo.newCounter } : credential
    )
    await db.update(users).set({ webauthnCredentials: credentials, updatedAt: new Date() }).where(eq(users.id, user.id))

    const token = await new SignJWT({
      purpose: 'webauthn',
      credentialId: stored.id,
      tenant_id: user.tenantId
    })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(user.id)
      .setIssuer(config.JWT_ISSUER)
      .setAudience(config.JWT_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime('5m')
      .setJti(randomUUID())
      .sign(new TextEncoder().encode(config.JWT_SECRET))

    return { verified: true, token, expiresIn: 300 }
  })
}
