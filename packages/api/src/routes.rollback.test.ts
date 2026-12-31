import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import Fastify from 'fastify'
import { SignJWT } from 'jose'

// ============================================================================
// Mocks - must be at top level before any other imports
// ============================================================================

// Mock ./schema.js first (imported by routes.ts)
vi.mock('./schema.js', () => ({
  policies: {},
  scopes: {},
  rules: {},
  allowlistEntries: {},
  revisions: {},
  manifests: {},
  auditEntries: {},
  tenants: {},
  users: {}
}))

// Mock ./db.js
vi.mock('./db.js', () => {
  const mockDb = {
    query: {
      revisions: {
        findFirst: vi.fn(),
        findMany: vi.fn()
      },
      policies: {
        findFirst: vi.fn(),
        findMany: vi.fn()
      },
      auditEntries: {
        findMany: vi.fn()
      },
      tenants: {
        findFirst: vi.fn()
      }
    },
    insert: vi.fn().mockReturnValue({
      values: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([{ id: 'audit-1' }])
      })
    }),
    update: vi.fn().mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(undefined)
      })
    }),
    delete: vi.fn().mockReturnValue({
      where: vi.fn().mockReturnValue({
        returning: vi.fn().mockResolvedValue([])
      })
    })
  }
  return { db: mockDb }
})

// Mock ./config.js
vi.mock('./config.js', () => ({
  config: {
    API_URL: 'http://localhost:3000',
    JWT_SECRET: 'test-secret',
    JWT_ISSUER: 'wafi-react',
    JWT_AUDIENCE: 'wafi-react-api',
    PORT: 3000,
    RPZ_ZONES: 'rpz.wafi.local',
    RPZ_REFRESH_INTERVAL_MS: 60000,
    RPZ_NOTIFY_CMD: undefined,
    ALLOWLIST_GIT_REPO: '',
    ALLOWLIST_GIT_BRANCH: 'main',
    ALLOWLIST_GIT_TOKEN: ''
  }
}))

// Mock ./signatures.js
vi.mock('./signatures.js', () => ({
  signManifest: vi.fn().mockResolvedValue({ jws: 'mock.jws.token' }),
  verifyManifestJWS: vi.fn().mockResolvedValue({ payload: {} }),
  generateJWKS: vi.fn().mockResolvedValue({ keys: [] })
}))

// Mock ./sse.js
vi.mock('./sse.js', () => ({
  broadcastSparkline: vi.fn(),
  broadcastAlert: vi.fn(),
  broadcastRevisionUpdate: vi.fn()
}))

// Mock wafi-react-core
vi.mock('wafi-react-core', async () => {
  const actual = await vi.importActual('wafi-react-core')
  return {
    ...actual,
    validateRollbackRequest: vi.fn().mockReturnValue({ valid: true }),
    hashRules: vi.fn().mockReturnValue('hash123'),
    hashScopes: vi.fn().mockReturnValue('hash456'),
    hashAllowlist: vi.fn().mockReturnValue('hash789'),
    diffRules: vi.fn().mockReturnValue({ added: [], removed: [], modified: [] }),
    validatePolicy: vi.fn().mockReturnValue({ valid: true }),
    validateTTL: vi.fn().mockReturnValue({ valid: true }),
    validateSurvivalAllowlist: vi.fn().mockReturnValue({ valid: true }),
    DeploymentStatus: actual.DeploymentStatus,
    AuditAction: actual.AuditAction,
    UserRole: actual.UserRole,
    ScopeName: actual.ScopeName,
    RuleType: actual.RuleType,
    RuleAction: actual.RuleAction
  }
})

// ============================================================================
// Now import the modules under test (after mocks)
// ============================================================================
import { registerRoutes } from './routes.js'
import { db } from './db.js'

async function webauthnToken(overrides: Record<string, unknown> = {}) {
  return new SignJWT({
    purpose: 'webauthn',
    tenant_id: 'tenant-1',
    credentialId: 'cred-1',
    ...overrides
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject('user-1')
    .setIssuer('wafi-react')
    .setAudience('wafi-react-api')
    .setExpirationTime('5m')
    .sign(new TextEncoder().encode('test-secret'))
}

describe('POST /api/v1/policies/:id/rollback', () => {
  let app: ReturnType<typeof Fastify>

  beforeEach(async () => {
    vi.clearAllMocks()

    app = Fastify({ logger: false })
    app.decorate('requireRole', () => async (request: any) => {
      request.user = { id: 'user-1', role: 'approver', tenantId: 'tenant-1' }
      request.tenantId = 'tenant-1'
    })
    await registerRoutes(app)
    await app.ready()
  })

  afterEach(async () => {
    await app.close()
  })

  const currentRevisionId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
  const targetRevisionId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
  const policyId = 'policy-1'

  const mockCurrentRevision = {
    id: currentRevisionId,
    policyId,
    status: 'active',
    rulesHash: 'hash1',
    scopesHash: 'hash2',
    allowlistHash: 'hash3'
  }

  const mockTargetRevision = {
    id: targetRevisionId,
    policyId,
    status: 'rolled_back',
    rulesHash: 'hashA',
    scopesHash: 'hashB',
    allowlistHash: 'hashC'
  }

  const mockPolicy = {
    id: policyId,
    tenantId: 'tenant-1',
    name: 'Test Policy',
    status: 'active',
    currentRevisionId,
    ttlSec: 3600
  }

  async function payload(overrides: Record<string, unknown> = {}) {
    return {
      revisionId: currentRevisionId,
      targetRevisionId,
      confirmKeyword: 'ROLLBACK',
      webauthnCredentialId: 'cred-1',
      webauthnToken: await webauthnToken(),
      ...overrides
    }
  }

  it('rejects rollback without required fields (Zod validation error)', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/api/v1/policies/${policyId}/rollback`,
      payload: {}
    })

    expect(response.statusCode).toBe(500)
  })

  it('rejects rollback with invalid confirmKeyword (Zod validation error)', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/api/v1/policies/${policyId}/rollback`,
      payload: await payload({ confirmKeyword: 'WRONG' })
    })

    expect(response.statusCode).toBe(500)
  })

  it('rejects a forged WebAuthn token', async () => {
    db.query.policies.findFirst.mockResolvedValueOnce(mockPolicy)
    db.query.revisions.findFirst
      .mockResolvedValueOnce(mockCurrentRevision)
      .mockResolvedValueOnce(mockTargetRevision)

    const response = await app.inject({
      method: 'POST',
      url: `/api/v1/policies/${policyId}/rollback`,
      payload: await payload({ webauthnToken: 'not.a.token' })
    })

    expect(response.statusCode).toBe(401)
    expect(JSON.parse(response.payload)).toEqual({ error: 'WebAuthn verification required' })
  })

  it('rejects a WebAuthn token issued for another credential', async () => {
    db.query.policies.findFirst.mockResolvedValueOnce(mockPolicy)
    db.query.revisions.findFirst
      .mockResolvedValueOnce(mockCurrentRevision)
      .mockResolvedValueOnce(mockTargetRevision)

    const response = await app.inject({
      method: 'POST',
      url: `/api/v1/policies/${policyId}/rollback`,
      payload: await payload({ webauthnToken: await webauthnToken({ credentialId: 'other-credential' }) })
    })

    expect(response.statusCode).toBe(401)
  })

  it('rejects a WebAuthn token issued for another tenant', async () => {
    db.query.policies.findFirst.mockResolvedValueOnce(mockPolicy)
    db.query.revisions.findFirst
      .mockResolvedValueOnce(mockCurrentRevision)
      .mockResolvedValueOnce(mockTargetRevision)

    const response = await app.inject({
      method: 'POST',
      url: `/api/v1/policies/${policyId}/rollback`,
      payload: await payload({ webauthnToken: await webauthnToken({ tenant_id: 'tenant-2' }) })
    })

    expect(response.statusCode).toBe(401)
  })

  it('rejects a policy that is not in the caller tenant', async () => {
    db.query.policies.findFirst.mockResolvedValueOnce(null)

    const response = await app.inject({
      method: 'POST',
      url: `/api/v1/policies/${policyId}/rollback`,
      payload: await payload()
    })

    expect(response.statusCode).toBe(404)
    expect(JSON.parse(response.payload)).toEqual({ error: 'Policy not found' })
  })

  it('rejects rollback when current revision not found', async () => {
    db.query.policies.findFirst.mockResolvedValueOnce(mockPolicy)
    db.query.revisions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(mockTargetRevision)

    const response = await app.inject({
      method: 'POST',
      url: `/api/v1/policies/${policyId}/rollback`,
      payload: await payload()
    })

    expect(response.statusCode).toBe(404)
    expect(JSON.parse(response.payload)).toEqual({ error: 'Revision not found' })
  })

  it('rejects rollback when target revision not found', async () => {
    db.query.policies.findFirst.mockResolvedValueOnce(mockPolicy)
    db.query.revisions.findFirst
      .mockResolvedValueOnce(mockCurrentRevision)
      .mockResolvedValueOnce(null)

    const response = await app.inject({
      method: 'POST',
      url: `/api/v1/policies/${policyId}/rollback`,
      payload: await payload()
    })

    expect(response.statusCode).toBe(404)
    expect(JSON.parse(response.payload)).toEqual({ error: 'Revision not found' })
  })

  it('rejects rollback when the revision is not the policy current revision', async () => {
    db.query.policies.findFirst.mockResolvedValueOnce({ ...mockPolicy, currentRevisionId: targetRevisionId })
    db.query.revisions.findFirst
      .mockResolvedValueOnce(mockCurrentRevision)
      .mockResolvedValueOnce(mockTargetRevision)

    const response = await app.inject({
      method: 'POST',
      url: `/api/v1/policies/${policyId}/rollback`,
      payload: await payload()
    })

    expect(response.statusCode).toBe(409)
    expect(JSON.parse(response.payload)).toEqual({ error: 'Revision is not the current revision of this policy' })
  })

  it('rejects rollback when validateRollbackRequest fails', async () => {
    const { validateRollbackRequest } = await import('wafi-react-core')
    vi.mocked(validateRollbackRequest).mockReturnValueOnce({ valid: false, error: 'Invalid rollback' })

    db.query.policies.findFirst.mockResolvedValueOnce(mockPolicy)
    db.query.revisions.findFirst
      .mockResolvedValueOnce(mockCurrentRevision)
      .mockResolvedValueOnce(mockTargetRevision)

    const response = await app.inject({
      method: 'POST',
      url: `/api/v1/policies/${policyId}/rollback`,
      payload: await payload()
    })

    expect(response.statusCode).toBe(400)
    expect(JSON.parse(response.payload)).toEqual({ error: 'Invalid rollback' })
  })

  it('successfully rolls back to target revision', async () => {
    const { validateRollbackRequest } = await import('wafi-react-core')
    vi.mocked(validateRollbackRequest).mockReturnValue({ valid: true })

    db.query.policies.findFirst.mockResolvedValueOnce(mockPolicy)
    db.query.revisions.findFirst
      .mockResolvedValueOnce(mockCurrentRevision)
      .mockResolvedValueOnce(mockTargetRevision)

    const response = await app.inject({
      method: 'POST',
      url: `/api/v1/policies/${policyId}/rollback`,
      payload: await payload()
    })

    expect(response.statusCode).toBe(200)
    const body = JSON.parse(response.payload)
    expect(body.success).toBe(true)
    expect(body.rolledBackTo).toBe(targetRevisionId)

    // current -> rolled_back, target -> active, policy -> active + new current
    expect(db.update).toHaveBeenCalledTimes(3)
    expect(db.insert).toHaveBeenCalled()
  })

  it('broadcasts revision update on rollback', async () => {
    const { validateRollbackRequest } = await import('wafi-react-core')
    vi.mocked(validateRollbackRequest).mockReturnValue({ valid: true })
    const { broadcastRevisionUpdate } = await import('./sse.js')

    db.query.policies.findFirst.mockResolvedValueOnce(mockPolicy)
    db.query.revisions.findFirst
      .mockResolvedValueOnce(mockCurrentRevision)
      .mockResolvedValueOnce(mockTargetRevision)

    await app.inject({
      method: 'POST',
      url: `/api/v1/policies/${policyId}/rollback`,
      payload: await payload()
    })

    expect(broadcastRevisionUpdate).toHaveBeenCalledWith(
      currentRevisionId,
      expect.objectContaining({
        status: 'rolled_back',
        rolledBackTo: targetRevisionId
      })
    )
  })

  it('requires approver role (via requireRole middleware)', async () => {
    const unauthorizedApp = Fastify({ logger: false })
    unauthorizedApp.decorate('requireRole', () => async (request: any, reply: any) => {
      return reply.code(403).send({ error: 'Forbidden' })
    })
    await registerRoutes(unauthorizedApp)
    await unauthorizedApp.ready()

    const response = await unauthorizedApp.inject({
      method: 'POST',
      url: `/api/v1/policies/${policyId}/rollback`,
      payload: await payload()
    })

    expect(response.statusCode).toBe(403)
    await unauthorizedApp.close()
  })
})
