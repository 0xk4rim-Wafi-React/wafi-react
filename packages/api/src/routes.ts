// wafi-react-api - Route registration
// All REST endpoints for policies, scopes, revisions, allowlist, manifest.

import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { jwtVerify } from 'jose'
import { db } from './db.js'
import {
  policies, scopes, rules, allowlistEntries, revisions, manifests, auditEntries, tenants, users
} from './schema.js'
import { eq, and, desc, sql } from 'drizzle-orm'
import { config } from './config.js'
import { requireAgent } from './apiKeys.js'
import { signManifest, verifyManifestJWS, generateJWKS } from './signatures.js'
import { broadcastSparkline, broadcastAlert, broadcastRevisionUpdate } from './sse.js'
import { hashRules, hashScopes, hashAllowlist, diffRules, validatePolicy } from 'wafi-react-core'
import type { CreatePolicyInput, CreateScopeInput, CreateRuleInput, CreateAllowlistEntryInput, RevisionId, UserId, TenantId } from 'wafi-react-core'
import { validateTTL, validateSurvivalAllowlist, validateRollbackRequest } from 'wafi-react-core'
import { DeploymentStatus, AuditAction, UserRole, ScopeName, RuleType, RuleAction } from 'wafi-react-core'

// ============================================================================
// Zod schemas for request validation
// ============================================================================

const CreateScopeInputSchema = z.object({
  name: z.enum(['site-web-prod', 'api-gateway', 'lab-dmz', 'workstations-vrf']),
  type: z.enum(['dns', 'ip', 'edge']),
  targets: z.array(z.string().min(1)).min(1),
  metadata: z.record(z.unknown()).optional()
})

const CreateRuleInputSchema = z.object({
  type: z.enum(['rpz', 'cidr', 'doh', 'dot', 'geoip']),
  value: z.string().min(1),
  action: z.enum(['nxdomain', 'drop', 'challenge', 'lockdown']),
  severity: z.enum(['low', 'medium', 'high', 'critical'])
})

const CreateAllowlistEntryInputSchema = z.object({
  type: z.enum(['domain', 'cidr', 'exact']),
  value: z.string().min(1),
  reason: z.string().min(1).max(500),
  source: z.enum(['git', 'api']),
  expiresAt: z.string().datetime().optional()
})

const CreatePolicyInputSchema = z.object({
  name: z.string().min(1).max(200),
  scopes: z.array(CreateScopeInputSchema).min(1),
  rules: z.array(CreateRuleInputSchema).min(1),
  allowlist: z.array(CreateAllowlistEntryInputSchema).min(1),
  ttlSec: z.number().int().min(300).max(86400)
})

const UpdatePolicyInputSchema = CreatePolicyInputSchema.partial()

const DeployCanaryInputSchema = z.object({
  revisionId: z.string().uuid()
})

const PromoteGlobalInputSchema = z.object({
  revisionId: z.string().uuid()
})

const RollbackInputSchema = z.object({
  revisionId: z.string().uuid(),
  targetRevisionId: z.string().uuid(),
  confirmKeyword: z.literal('ROLLBACK'),
  webauthnCredentialId: z.string().min(1),
  webauthnToken: z.string().min(1),
  assertion: z.unknown().optional()
})

const AllowlistSyncInputSchema = z.object({
  entries: z.array(CreateAllowlistEntryInputSchema).min(1)
})

// ============================================================================
// Route registration
// ============================================================================

export async function registerRoutes(app: FastifyInstance) {
  // ============================================================================
  // JWKS endpoint (public)
  // ============================================================================
  app.get('/.well-known/jwks.json', async () => {
    return generateJWKS()
  })

  // ============================================================================
  // Manifest endpoint (for SDK/agents)
  // ============================================================================
  app.get('/api/v1/manifest', { preHandler: [requireAgent] }, async (request, reply) => {
    const tenantId = request.tenantId!

    const policy = await db.query.policies.findFirst({
      where: and(eq(policies.tenantId, tenantId), eq(policies.status, 'active')),
      with: { scopes: true, rules: true }
    })

    if (!policy || !policy.currentRevisionId) {
      return reply.code(404).send({ error: 'No active revision' })
    }

    const revision = await db.query.revisions.findFirst({
      where: eq(revisions.id, policy.currentRevisionId),
      with: { manifest: true }
    })

    if (!revision || !revision.manifest) {
      return reply.code(404).send({ error: 'Manifest not found' })
    }

    if (new Date(revision.manifest.expiresAt) < new Date()) {
      return reply.code(410).send({ error: 'Manifest expired' })
    }

    const allowlist = await db.query.allowlistEntries.findMany({
      where: eq(allowlistEntries.tenantId, tenantId)
    })

    return {
      revisionId: revision.id,
      mode: policy.scopes.some((s: typeof scopes.$inferSelect) => s.type === 'edge') ? 'challenge' : 'observe',
      rules: policy.rules.map((r: typeof rules.$inferSelect) => ({ type: r.type, value: r.value, action: r.action })),
      allowlist: allowlist.map((entry: typeof allowlistEntries.$inferSelect) => ({ type: entry.type, value: entry.value })),
      expiresAt: revision.manifest.expiresAt,
      nonce: revision.manifest.nonce
    }
  })

  app.get('/api/v1/revisions/:id', { preHandler: [app.requireRole('viewer')] }, async (request, reply) => {
    const tenantId = getTenantId(request)
    const params = request.params as { id: string }
    const revision = await db.query.revisions.findFirst({
      where: eq(revisions.id, params.id),
      with: { policy: true, manifest: true }
    })
    if (!revision || revision.policy.tenantId !== tenantId) {
      return reply.code(404).send({ error: 'Revision not found' })
    }
    return revision
  })

  // ============================================================================
  // Policies CRUD
  // ============================================================================
  app.get('/api/v1/policies', { preHandler: [app.requireRole('viewer')] }, async (request) => {
    const tenantId = getTenantId(request)
    return db.query.policies.findMany({
      where: eq(policies.tenantId, tenantId),
      orderBy: desc(policies.createdAt),
      with: { scopes: true, rules: true }
    })
  })

  app.get('/api/v1/policies/current', { preHandler: [app.requireRole('viewer')] }, async (request, reply) => {
    const tenantId = getTenantId(request)
    const policy = await db.query.policies.findFirst({
      where: eq(policies.tenantId, tenantId),
      orderBy: desc(policies.updatedAt),
      with: { scopes: true, rules: true }
    })
    if (!policy) return reply.code(404).send({ error: 'Policy not found' })
    return policy
  })

  app.get('/api/v1/policies/:id', { preHandler: [app.requireRole('viewer')] }, async (request, reply) => {
    const tenantId = getTenantId(request)
    const params = request.params as { id: string }
    const policy = await db.query.policies.findFirst({
      where: and(eq(policies.id, params.id), eq(policies.tenantId, tenantId)),
      with: { scopes: true, rules: true }
    })
    if (!policy) return reply.code(404).send({ error: 'Policy not found' })

    // Fetch allowlist separately (tenant-scoped)
    const allowlist = await db.query.allowlistEntries.findMany({
      where: eq(allowlistEntries.tenantId, tenantId)
    })

    return { ...policy, allowlist }
  })

  app.post('/api/v1/policies', { preHandler: [app.requireRole('operator')] }, async (request, reply) => {
    const tenantId = getTenantId(request)
    const input = CreatePolicyInputSchema.parse(request.body)

    // Validate TTL
    const ttlCheck = validateTTL(input.ttlSec)
    if (!ttlCheck.valid) {
      return reply.code(400).send({ error: ttlCheck.error })
    }

    // Validate survival allowlist
    const allowlistCheck = validateSurvivalAllowlist(input.allowlist as any)
    if (!allowlistCheck.valid) {
      return reply.code(400).send({ error: 'Survival allowlist incomplete', missing: allowlistCheck.missing })
    }

    // Create policy in draft status
    const [policy] = await db.insert(policies).values({
      tenantId,
      name: input.name,
      ttlSec: input.ttlSec,
      status: 'draft'
    }).returning()

    if (!policy) return reply.code(500).send({ error: 'Failed to create policy' })

    // Create scopes
    const scopeInserts = input.scopes.map(s => ({ policyId: policy.id, ...s }))
    await db.insert(scopes).values(scopeInserts)

    // Create rules
    const ruleInserts = input.rules.map(r => ({ policyId: policy.id, ...r }))
    await db.insert(rules).values(ruleInserts)

    // Create allowlist entries
    const allowlistInserts = input.allowlist.map(a => ({
      tenantId,
      type: a.type,
      value: a.value,
      reason: a.reason,
      source: a.source,
      expiresAt: a.expiresAt ? new Date(a.expiresAt) : null
    }))
    await db.insert(allowlistEntries).values(allowlistInserts)

    // Audit
    await db.insert(auditEntries).values({
      tenantId,
      actorId: request.user!.id,
      actorRole: request.user!.role,
      action: 'create_policy',
      diff: { policy: input }
    })

    return reply.code(201).send({ ...policy, scopes: input.scopes, rules: input.rules, allowlist: input.allowlist })
  })

  app.patch('/api/v1/policies/:id', { preHandler: [app.requireRole('operator')] }, async (request, reply) => {
    const tenantId = getTenantId(request)
    const input = UpdatePolicyInputSchema.parse(request.body)
    const params = request.params as { id: string }

    const policy = await db.query.policies.findFirst({
      where: and(eq(policies.id, params.id), eq(policies.tenantId, tenantId))
    })
    if (!policy) return reply.code(404).send({ error: 'Policy not found' })
    if (policy.status !== 'draft') {
      return reply.code(409).send({ error: 'Can only update draft policies' })
    }

    // Update policy fields
    const updates: any = {}
    if (input.name) updates.name = input.name
    if (input.ttlSec) {
      const ttlCheck = validateTTL(input.ttlSec)
      if (!ttlCheck.valid) return reply.code(400).send({ error: ttlCheck.error })
      updates.ttlSec = input.ttlSec
    }
    if (Object.keys(updates).length > 0) {
      updates.updatedAt = new Date()
      await db.update(policies).set(updates).where(eq(policies.id, policy.id))
    }

    // Update scopes/rules/allowlist if provided (replace strategy)
    if (input.scopes) {
      await db.delete(scopes).where(eq(scopes.policyId, policy.id))
      await db.insert(scopes).values(input.scopes.map(s => ({ policyId: policy.id, ...s })))
    }
    if (input.rules) {
      await db.delete(rules).where(eq(rules.policyId, policy.id))
      await db.insert(rules).values(input.rules.map(r => ({ policyId: policy.id, ...r })))
    }
    if (input.allowlist) {
      const allowlistCheck = validateSurvivalAllowlist(input.allowlist as any)
      if (!allowlistCheck.valid) {
        return reply.code(400).send({ error: 'Survival allowlist incomplete', missing: allowlistCheck.missing })
      }
      await db.delete(allowlistEntries).where(eq(allowlistEntries.tenantId, tenantId))
      await db.insert(allowlistEntries).values(input.allowlist.map(a => ({
        tenantId,
        type: a.type,
        value: a.value,
        reason: a.reason,
        source: a.source,
        expiresAt: a.expiresAt ? new Date(a.expiresAt) : null
      })))
    }

    return { success: true }
  })

  app.delete('/api/v1/policies/:id', { preHandler: [app.requireRole('admin')] }, async (request, reply) => {
    const tenantId = getTenantId(request)
    const params = request.params as { id: string }
    const result = await db.delete(policies).where(and(eq(policies.id, params.id), eq(policies.tenantId, tenantId))).returning()
    if (result.length === 0) return reply.code(404).send({ error: 'Policy not found' })
    return { success: true }
  })

  // ============================================================================
  // Policy diff (for Configuration view)
  // ============================================================================
  app.get('/api/v1/policies/:id/diff', { preHandler: [app.requireRole('viewer')] }, async (request, reply) => {
    const tenantId = getTenantId(request)
    const params = request.params as { id: string }
    const policy = await db.query.policies.findFirst({
      where: and(eq(policies.id, params.id), eq(policies.tenantId, tenantId)),
      with: { scopes: true, rules: true }
    })
    if (!policy) return reply.code(404).send({ error: 'Policy not found' })

    // Get current active revision rules for comparison
    let currentRules: any[] = []
    if (policy.currentRevisionId) {
      const rev = await db.query.revisions.findFirst({
        where: eq(revisions.id, policy.currentRevisionId)
      })
      // In production, fetch rules from revision snapshot
    }

    // For now, return empty diff (draft vs active)
    return {
      added: [],
      removed: [],
      modified: [],
      sharedDomains: [],
      cdnDomains: []
    }
  })

  // ============================================================================
  // Deployment: finalize plan -> create revision -> deploy canary
  // ============================================================================
  app.post('/api/v1/policies/:id/validate', { preHandler: [app.requireRole('operator')] }, async (request, reply) => {
    const tenantId = getTenantId(request)
    const params = request.params as { id: string }
    const policy = await db.query.policies.findFirst({
      where: and(eq(policies.id, params.id), eq(policies.tenantId, tenantId)),
      with: { scopes: true, rules: true }
    })
    if (!policy) return reply.code(404).send({ error: 'Policy not found' })

    const allowlist = await db.query.allowlistEntries.findMany({
      where: eq(allowlistEntries.tenantId, tenantId)
    })
    const validation = validatePolicy({ ...policy, allowlist } as any)
    return { valid: validation.valid, errors: validation.errors, warnings: validation.warnings }
  })

  app.get('/api/v1/policies/:id/revisions', { preHandler: [app.requireRole('viewer')] }, async (request, reply) => {
    const tenantId = getTenantId(request)
    const params = request.params as { id: string }
    const policy = await db.query.policies.findFirst({
      where: and(eq(policies.id, params.id), eq(policies.tenantId, tenantId))
    })
    if (!policy) return reply.code(404).send({ error: 'Policy not found' })

    return db.query.revisions.findMany({
      where: eq(revisions.policyId, policy.id),
      orderBy: desc(revisions.createdAt),
      with: { manifest: true }
    })
  })

  app.post('/api/v1/policies/:id/finalize', { preHandler: [app.requireRole('approver')] }, async (request, reply) => {
    const tenantId = getTenantId(request)
    const params = request.params as { id: string }
    const policy = await db.query.policies.findFirst({
      where: and(eq(policies.id, params.id), eq(policies.tenantId, tenantId)),
      with: { scopes: true, rules: true }
    })
    if (!policy) return reply.code(404).send({ error: 'Policy not found' })
    if (policy.status !== 'draft') {
      return reply.code(409).send({ error: 'Policy not in draft status' })
    }

    // Fetch allowlist separately (tenant-scoped)
    const allowlist = await db.query.allowlistEntries.findMany({
      where: eq(allowlistEntries.tenantId, tenantId)
    })

    // Validate policy
    const validation = validatePolicy({ ...policy, allowlist } as any)
    if (!validation.valid) {
      return reply.code(400).send({ error: 'Policy validation failed', errors: validation.errors })
    }

    // Calculate hashes
    const rulesHash = hashRules(policy.rules as any)
    const scopesHash = hashScopes(policy.scopes as any)
    const allowlistHash = hashAllowlist(allowlist as any)

    // Create manifest
    const issuedAt = new Date()
    const expiresAt = new Date(issuedAt.getTime() + policy.ttlSec * 1000)
    const nonce = crypto.randomUUID()

    const manifestPayload = {
      revisionId: `rev_${crypto.randomUUID()}` as RevisionId,
      tenantId: tenantId as TenantId,
      scopes: policy.scopes.map((s: typeof scopes.$inferSelect) => s.name),
      rulesHash,
      issuedAt: issuedAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
      nonce
    }

    const { jws } = await signManifest(manifestPayload)

    // Create revision
    const [revision] = await db.insert(revisions).values({
      policyId: policy.id,
      rulesHash,
      scopesHash,
      allowlistHash,
      manifestJws: jws,
      status: 'plan_fige'
    }).returning()

    if (!revision) return reply.code(500).send({ error: 'Failed to create revision' })

    // Create manifest record
    await db.insert(manifests).values({
      revisionId: revision.id,
      tenantId,
      scopes: policy.scopes.map((s: typeof scopes.$inferSelect) => s.name),
      rulesHash,
      issuedAt,
      expiresAt,
      nonce
    })

    // Update policy status
    await db.update(policies).set({ status: 'plan_fige', currentRevisionId: revision.id, updatedAt: new Date() }).where(eq(policies.id, policy.id))

    // Audit
    await db.insert(auditEntries).values({
      tenantId,
      revisionId: revision.id,
      actorId: request.user!.id,
      actorRole: request.user!.role,
      action: 'create_revision',
      diff: { revisionId: revision.id, rulesHash, scopesHash, allowlistHash }
    })

    broadcastRevisionUpdate(revision.id, { status: 'plan_fige', revisionId: revision.id })

    return { revisionId: revision.id, manifest: manifestPayload }
  })

  app.post('/api/v1/policies/:id/deploy-canary', { preHandler: [app.requireRole('approver')] }, async (request, reply) => {
    const tenantId = getTenantId(request)
    const { revisionId } = DeployCanaryInputSchema.parse(request.body)
    const params = request.params as { id: string }

    const revision = await db.query.revisions.findFirst({
      where: and(eq(revisions.id, revisionId), eq(revisions.policyId, params.id))
    })
    if (!revision) return reply.code(404).send({ error: 'Revision not found' })
    if (revision.status !== 'plan_fige') {
      return reply.code(409).send({ error: 'Revision not in plan_fige status' })
    }

    // Update revision status
    await db.update(revisions).set({ status: 'canary', deployedAt: new Date() }).where(eq(revisions.id, revisionId))
    await db.update(policies).set({ status: 'canary', updatedAt: new Date() }).where(eq(policies.id, params.id))

    // Audit
    await db.insert(auditEntries).values({
      tenantId,
      revisionId,
      actorId: request.user!.id,
      actorRole: request.user!.role,
      action: 'deploy_canary'
    })

    broadcastRevisionUpdate(revisionId, { status: 'canary' })

    return { success: true, revisionId }
  })

  app.post('/api/v1/policies/:id/promote-global', { preHandler: [app.requireRole('approver')] }, async (request, reply) => {
    const tenantId = getTenantId(request)
    const { revisionId } = PromoteGlobalInputSchema.parse(request.body)
    const params = request.params as { id: string }

    const revision = await db.query.revisions.findFirst({
      where: and(eq(revisions.id, revisionId), eq(revisions.policyId, params.id))
    })
    if (!revision) return reply.code(404).send({ error: 'Revision not found' })
    if (revision.status !== 'canary') {
      return reply.code(409).send({ error: 'Revision not in canary status' })
    }

    // Update revision status
    await db.update(revisions).set({ status: 'active' }).where(eq(revisions.id, revisionId))
    await db.update(policies).set({ status: 'active', updatedAt: new Date() }).where(eq(policies.id, params.id))

    // Audit
    await db.insert(auditEntries).values({
      tenantId,
      revisionId,
      actorId: request.user!.id,
      actorRole: request.user!.role,
      action: 'promote_global'
    })

    broadcastRevisionUpdate(revisionId, { status: 'active' })

    return { success: true, revisionId }
  })

  app.post('/api/v1/policies/:id/rollback', { preHandler: [app.requireRole('approver')] }, async (request, reply) => {
    const tenantId = getTenantId(request)
    const input = RollbackInputSchema.parse(request.body)
    const params = request.params as { id: string }

    // The policy must belong to the caller's tenant, and both revisions must
    // belong to that same policy. Without this, an approver could roll back a
    // revision from another tenant by guessing its UUID.
    const policy = await db.query.policies.findFirst({
      where: and(eq(policies.id, params.id), eq(policies.tenantId, tenantId))
    })
    if (!policy) {
      return reply.code(404).send({ error: 'Policy not found' })
    }

    const currentRevision = await db.query.revisions.findFirst({
      where: and(eq(revisions.id, input.revisionId), eq(revisions.policyId, policy.id))
    })
    const targetRevision = await db.query.revisions.findFirst({
      where: and(eq(revisions.id, input.targetRevisionId), eq(revisions.policyId, policy.id))
    })

    if (!currentRevision || !targetRevision) {
      return reply.code(404).send({ error: 'Revision not found' })
    }

    if (policy.currentRevisionId !== currentRevision.id) {
      return reply.code(409).send({ error: 'Revision is not the current revision of this policy' })
    }

    // Verify the short-lived WebAuthn assertion token.
    let webauthnValid = false
    try {
      const { payload } = await jwtVerify(
        input.webauthnToken,
        new TextEncoder().encode(config.JWT_SECRET),
        { issuer: config.JWT_ISSUER, audience: config.JWT_AUDIENCE }
      )
      webauthnValid = payload.purpose === 'webauthn' &&
        payload.sub === request.user!.id &&
        payload.tenant_id === tenantId &&
        payload.credentialId === input.webauthnCredentialId
    } catch {
      webauthnValid = false
    }

    if (!webauthnValid) {
      return reply.code(401).send({ error: 'WebAuthn verification required' })
    }

    const validation = validateRollbackRequest(
      { ...input, requestedBy: request.user!.id, requestedAt: new Date().toISOString() } as any,
      request.user! as any,
      targetRevision as any,
      currentRevision as any
    )
    if (!validation.valid) {
      return reply.code(400).send({ error: validation.error })
    }

    // Update statuses
    await db.update(revisions).set({ status: 'rolled_back', rolledBackAt: new Date() }).where(eq(revisions.id, input.revisionId))
    await db.update(revisions).set({ status: 'active' }).where(eq(revisions.id, input.targetRevisionId))
    await db.update(policies).set({ status: 'active', currentRevisionId: input.targetRevisionId, updatedAt: new Date() }).where(eq(policies.id, params.id))

    // Audit
    await db.insert(auditEntries).values({
      tenantId,
      revisionId: input.revisionId,
      actorId: request.user!.id,
      actorRole: request.user!.role,
      action: 'rollback',
      diff: { from: input.revisionId, to: input.targetRevisionId }
    })

    broadcastRevisionUpdate(input.revisionId, { status: 'rolled_back', rolledBackTo: input.targetRevisionId })

    return { success: true, rolledBackTo: input.targetRevisionId }
  })

  // ============================================================================
  // Allowlist management
  // ============================================================================
  app.get('/api/v1/allowlist', { preHandler: [app.requireRole('viewer')] }, async (request) => {
    const tenantId = getTenantId(request)
    return db.query.allowlistEntries.findMany({
      where: eq(allowlistEntries.tenantId, tenantId),
      orderBy: desc(allowlistEntries.createdAt)
    })
  })

  app.post('/api/v1/allowlist', { preHandler: [app.requireRole('operator')] }, async (request, reply) => {
    const tenantId = getTenantId(request)
    const input = CreateAllowlistEntryInputSchema.parse(request.body)

    const [entry] = await db.insert(allowlistEntries).values({
      tenantId,
      type: input.type,
      value: input.value,
      reason: input.reason,
      source: input.source,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null
    }).returning()

    await db.insert(auditEntries).values({
      tenantId,
      actorId: request.user!.id,
      actorRole: request.user!.role,
      action: 'create_allowlist',
      diff: { entry }
    })

    return reply.code(201).send(entry)
  })

  app.delete('/api/v1/allowlist/:id', { preHandler: [app.requireRole('operator')] }, async (request, reply) => {
    const tenantId = getTenantId(request)
    const params = request.params as { id: string }
    const result = await db.delete(allowlistEntries).where(and(eq(allowlistEntries.id, params.id), eq(allowlistEntries.tenantId, tenantId))).returning()
    if (result.length === 0) return reply.code(404).send({ error: 'Not found' })
    return { success: true }
  })

  app.post('/api/v1/allowlist/sync', { preHandler: [app.requireRole('operator')] }, async (request, reply) => {
    const tenantId = getTenantId(request)
    const input = AllowlistSyncInputSchema.parse(request.body)
    let applied = 0

    for (const entry of input.entries) {
      const existing = await db.query.allowlistEntries.findFirst({
        where: and(
          eq(allowlistEntries.tenantId, tenantId),
          eq(allowlistEntries.type, entry.type),
          eq(allowlistEntries.value, entry.value)
        )
      })
      const expiresAt = entry.expiresAt ? new Date(entry.expiresAt) : null

      if (existing) {
        await db.update(allowlistEntries)
          .set({ reason: entry.reason, source: entry.source, expiresAt, updatedAt: new Date() })
          .where(eq(allowlistEntries.id, existing.id))
      } else {
        await db.insert(allowlistEntries).values({
          tenantId,
          type: entry.type,
          value: entry.value,
          reason: entry.reason,
          source: entry.source,
          expiresAt
        })
      }
      applied += 1
    }

    await db.insert(auditEntries).values({
      tenantId,
      actorId: request.user!.id,
      actorRole: request.user!.role,
      action: 'update_allowlist',
      diff: { applied, source: 'sync' }
    })

    return { applied }
  })

  app.patch('/api/v1/allowlist/:id', { preHandler: [app.requireRole('operator')] }, async (request, reply) => {
    const tenantId = getTenantId(request)
    const params = request.params as { id: string }
    const input = CreateAllowlistEntryInputSchema.partial().parse(request.body)

    const existing = await db.query.allowlistEntries.findFirst({
      where: and(eq(allowlistEntries.id, params.id), eq(allowlistEntries.tenantId, tenantId))
    })
    if (!existing) return reply.code(404).send({ error: 'Not found' })

    const updates: any = { updatedAt: new Date() }
    if (input.type) updates.type = input.type
    if (input.value) updates.value = input.value
    if (input.reason) updates.reason = input.reason
    if (input.source) updates.source = input.source
    if (input.expiresAt !== undefined) updates.expiresAt = input.expiresAt ? new Date(input.expiresAt) : null

    const [updated] = await db.update(allowlistEntries).set(updates).where(eq(allowlistEntries.id, existing.id)).returning()

    await db.insert(auditEntries).values({
      tenantId,
      actorId: request.user!.id,
      actorRole: request.user!.role,
      action: 'update_allowlist',
      diff: { id: existing.id, updates }
    })

    return updated
  })

  // ============================================================================
  // Audit log
  // ============================================================================
  app.get('/api/v1/audit', { preHandler: [app.requireRole('viewer')] }, async (request) => {
    const tenantId = getTenantId(request)
    const query = request.query as { limit?: string; offset?: string }
    const limit = Math.min(Number(query.limit) || 100, 1000)
    const offset = Number(query.offset) || 0

    return db.query.auditEntries.findMany({
      where: eq(auditEntries.tenantId, tenantId),
      orderBy: desc(auditEntries.timestamp),
      limit,
      offset,
      with: { actor: true, revision: true }
    })
  })

  // ============================================================================
  // Health & metrics (for agents)
  // ============================================================================
  app.get('/api/v1/agents/policy', { preHandler: [requireAgent] }, async (request, reply) => {
    const tenantId = request.tenantId!
    const policy = await db.query.policies.findFirst({
      where: and(eq(policies.tenantId, tenantId), eq(policies.status, 'active')),
      orderBy: desc(policies.updatedAt),
      with: { scopes: true, rules: true }
    })
    if (!policy) return reply.code(404).send({ error: 'Policy not found' })
    return policy
  })

  app.get('/api/v1/agents/allowlist', { preHandler: [requireAgent] }, async (request) => {
    const tenantId = request.tenantId!
    return db.query.allowlistEntries.findMany({
      where: eq(allowlistEntries.tenantId, tenantId),
      orderBy: desc(allowlistEntries.createdAt)
    })
  })

  app.post('/api/v1/agents/metrics', { preHandler: [requireAgent] }, async (request, reply) => {
    // Agents push metrics here
    const { revisionId, ...metrics } = request.body as any
    if (revisionId) {
      broadcastSparkline(request.tenantId!, metrics as any)
    }
    return { success: true }
  })

  app.post('/api/v1/agents/alerts', { preHandler: [requireAgent] }, async (request, reply) => {
    const alert = request.body as any
    broadcastAlert(request.tenantId!, alert)
    return { success: true }
  })
}

function getTenantId(request: any): string {
  if (!request.tenantId) {
    throw new Error('Tenant context not available')
  }
  return request.tenantId
}