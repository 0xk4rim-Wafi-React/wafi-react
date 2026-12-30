// wafi-react-core - Validation tests
// Survival allowlist, TTL bounds, JWS signature, rollback double-confirm, chaos cases.

import { describe, it, expect } from 'vitest'
import {
  validateSurvivalAllowlist,
  validatePolicyAllowlist,
  validateTTL,
  validatePolicy,
  validateRollbackRequest,
  TTL_BOUNDS,
  CRITICAL_ALLOWLIST_TYPES
} from '../src/validation'
import type { Policy, AllowlistEntry, User, RollbackRequest, Revision } from '../src/types'
import { AllowlistType, AllowlistSource, UserRole, RuleAction, ScopeType } from '../src/types'

describe('Survival Allowlist Validation', () => {
  const createAllowlistEntry = (overrides: Partial<AllowlistEntry> = {}): AllowlistEntry => ({
    id: 'al_1',
    tenantId: 'tenant_1',
    type: 'domain',
    value: 'auth.example.com',
    reason: 'Auth service',
    source: 'git',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides
  })

  const createPolicy = (allowlist: AllowlistEntry[]): Policy => ({
    id: 'pol_1',
    tenantId: 'tenant_1',
    name: 'Test Policy',
    scopes: [{ id: 'scope_1', policyId: 'pol_1', name: 'site-web-prod', type: 'dns', targets: ['example.com'], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }],
    rules: [{ id: 'rule_1', policyId: 'pol_1', type: 'rpz', value: 'malicious.com', action: 'nxdomain', severity: 'high', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }],
    allowlist,
    ttlSec: 3600,
    status: 'draft',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  })

  it('passes with all critical types present', () => {
    const allowlist = [
      createAllowlistEntry({ value: 'auth.example.com', reason: 'Auth' }),
      createAllowlistEntry({ value: 'ntp.example.com', reason: 'NTP' }),
      createAllowlistEntry({ value: 'monitoring.example.com', reason: 'Monitoring' }),
      createAllowlistEntry({ value: 'payment.example.com', reason: 'Payment' })
    ]
    const result = validateSurvivalAllowlist(allowlist)
    expect(result.valid).toBe(true)
    expect(result.missing).toHaveLength(0)
  })

  it('fails when auth domain missing', () => {
    const allowlist = [
      createAllowlistEntry({ value: 'ntp.example.com' }),
      createAllowlistEntry({ value: 'monitoring.example.com' }),
      createAllowlistEntry({ value: 'payment.example.com' })
    ]
    const result = validateSurvivalAllowlist(allowlist)
    expect(result.valid).toBe(false)
    expect(result.missing.some(m => m.description === 'Authentication/Identity')).toBe(true)
  })

  it('fails when NTP domain missing', () => {
    const allowlist = [
      createAllowlistEntry({ value: 'auth.example.com' }),
      createAllowlistEntry({ value: 'monitoring.example.com' }),
      createAllowlistEntry({ value: 'payment.example.com' })
    ]
    const result = validateSurvivalAllowlist(allowlist)
    expect(result.valid).toBe(false)
    expect(result.missing.some(m => m.description === 'NTP/Time sync')).toBe(true)
  })

  it('fails when monitoring domain missing', () => {
    const allowlist = [
      createAllowlistEntry({ value: 'auth.example.com' }),
      createAllowlistEntry({ value: 'ntp.example.com' }),
      createAllowlistEntry({ value: 'payment.example.com' })
    ]
    const result = validateSurvivalAllowlist(allowlist)
    expect(result.valid).toBe(false)
    expect(result.missing.some(m => m.description === 'Monitoring/Alerting')).toBe(true)
  })

  it('fails when payment domain missing', () => {
    const allowlist = [
      createAllowlistEntry({ value: 'auth.example.com' }),
      createAllowlistEntry({ value: 'ntp.example.com' }),
      createAllowlistEntry({ value: 'monitoring.example.com' })
    ]
    const result = validateSurvivalAllowlist(allowlist)
    expect(result.valid).toBe(false)
    expect(result.missing.some(m => m.description === 'Payment/Finance')).toBe(true)
  })

  it('ignores expired entries', () => {
    const expired = new Date(Date.now() - 86400000).toISOString() // Yesterday
    const allowlist = [
      createAllowlistEntry({ value: 'auth.example.com', expiresAt: expired }),
      createAllowlistEntry({ value: 'ntp.example.com' }),
      createAllowlistEntry({ value: 'monitoring.example.com' }),
      createAllowlistEntry({ value: 'payment.example.com' })
    ]
    const result = validateSurvivalAllowlist(allowlist)
    expect(result.valid).toBe(false)
    expect(result.missing.some(m => m.description === 'Authentication/Identity')).toBe(true)
  })

  it('validates policy allowlist integration', () => {
    const allowlist = [
      createAllowlistEntry({ value: 'auth.example.com' }),
      createAllowlistEntry({ value: 'ntp.example.com' }),
      createAllowlistEntry({ value: 'monitoring.example.com' }),
      createAllowlistEntry({ value: 'payment.example.com' })
    ]
    const policy = createPolicy(allowlist)
    const result = validatePolicyAllowlist(policy)
    expect(result.valid).toBe(true)
  })
})

describe('TTL Validation', () => {
  it('passes for default 3600', () => {
    expect(validateTTL(3600).valid).toBe(true)
  })

  it('passes for min 300', () => {
    expect(validateTTL(300).valid).toBe(true)
  })

  it('passes for max 86400', () => {
    expect(validateTTL(86400).valid).toBe(true)
  })

  it('fails below min', () => {
    const result = validateTTL(299)
    expect(result.valid).toBe(false)
    expect(result.error).toContain('300')
  })

  it('fails above max', () => {
    const result = validateTTL(86401)
    expect(result.valid).toBe(false)
    expect(result.error).toContain('86400')
  })

  it('fails for non-integer', () => {
    const result = validateTTL(3600.5)
    expect(result.valid).toBe(false)
    expect(result.error).toContain('integer')
  })

  it('TTL_BOUNDS constants correct', () => {
    expect(TTL_BOUNDS.MIN).toBe(300)
    expect(TTL_BOUNDS.MAX).toBe(86400)
    expect(TTL_BOUNDS.DEFAULT).toBe(3600)
  })
})

describe('Policy Validation (comprehensive)', () => {
  const createPolicy = (overrides: Partial<Policy> = {}): Policy => ({
    id: 'pol_1',
    tenantId: 'tenant_1',
    name: 'Test Policy',
    scopes: [
      { id: 'scope_1', policyId: 'pol_1', name: 'site-web-prod', type: 'dns', targets: ['example.com'], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'scope_2', policyId: 'pol_1', name: 'api-gateway', type: 'ip', targets: ['10.0.0.0/8'], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'scope_3', policyId: 'pol_1', name: 'lab-dmz', type: 'edge', targets: ['lab.example.com'], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    ],
    rules: [
      { id: 'rule_1', policyId: 'pol_1', type: 'rpz', value: 'malicious.com', action: 'nxdomain', severity: 'high', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'rule_2', policyId: 'pol_1', type: 'cidr', value: '192.168.1.0/24', action: 'drop', severity: 'medium', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'rule_3', policyId: 'pol_1', type: 'geoip', value: 'CN', action: 'challenge', severity: 'low', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    ],
    allowlist: [
      { id: 'al_1', tenantId: 'tenant_1', type: 'domain', value: 'auth.example.com', reason: 'Auth', source: 'git', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'al_2', tenantId: 'tenant_1', type: 'domain', value: 'ntp.example.com', reason: 'NTP', source: 'git', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'al_3', tenantId: 'tenant_1', type: 'domain', value: 'monitoring.example.com', reason: 'Monitoring', source: 'git', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: 'al_4', tenantId: 'tenant_1', type: 'domain', value: 'payment.example.com', reason: 'Payment', source: 'git', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    ],
    ttlSec: 3600,
    status: 'draft',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides
  })

  it('passes for valid policy', () => {
    const result = validatePolicy(createPolicy())
    expect(result.valid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  it('fails when survival allowlist incomplete', () => {
    const policy = createPolicy({
      allowlist: [
        { id: 'al_1', tenantId: 'tenant_1', type: 'domain', value: 'auth.example.com', reason: 'Auth', source: 'git', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
      ]
    })
    const result = validatePolicy(policy)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('Survival allowlist'))).toBe(true)
  })

  it('fails when TTL out of bounds', () => {
    const policy = createPolicy({ ttlSec: 200 })
    const result = validatePolicy(policy)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('TTL'))).toBe(true)
  })

  it('warns when no blocking rules', () => {
    const policy = createPolicy({
      rules: [
        { id: 'rule_1', policyId: 'pol_1', type: 'geoip', value: 'CN', action: 'challenge', severity: 'low', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
        { id: 'rule_2', policyId: 'pol_1', type: 'rpz', value: 'tracker.com', action: 'lockdown', severity: 'low', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
      ]
    })
    const result = validatePolicy(policy)
    expect(result.valid).toBe(true) // Warning, not error
    expect(result.warnings.some(w => w.includes('blocking rules'))).toBe(true)
  })

  it('fails when RPZ rules but no DNS scope', () => {
    const policy = createPolicy({
      scopes: [
        { id: 'scope_1', policyId: 'pol_1', name: 'api-gateway', type: 'ip', targets: ['10.0.0.0/8'], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
      ]
    })
    const result = validatePolicy(policy)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('RPZ rules require'))).toBe(true)
  })

  it('fails when CIDR rules but no IP scope', () => {
    const policy = createPolicy({
      scopes: [
        { id: 'scope_1', policyId: 'pol_1', name: 'site-web-prod', type: 'dns', targets: ['example.com'], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
      ],
      rules: [
        { id: 'rule_1', policyId: 'pol_1', type: 'cidr', value: '192.168.1.0/24', action: 'drop', severity: 'medium', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
      ]
    })
    const result = validatePolicy(policy)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('CIDR rules require'))).toBe(true)
  })

  it('fails when challenge/lockdown rules but no Edge scope', () => {
    const policy = createPolicy({
      scopes: [
        { id: 'scope_1', policyId: 'pol_1', name: 'site-web-prod', type: 'dns', targets: ['example.com'], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
      ],
      rules: [
        { id: 'rule_1', policyId: 'pol_1', type: 'rpz', value: 'malicious.com', action: 'challenge', severity: 'high', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
      ]
    })
    const result = validatePolicy(policy)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('Edge scope'))).toBe(true)
  })
})

describe('Rollback Validation', () => {
  const createUser = (role: UserRole): User => ({
    id: 'user_1',
    tenantId: 'tenant_1',
    email: 'test@example.com',
    name: 'Test User',
    role,
    webauthnCredentials: [{ id: 'cred_1', publicKey: 'key', counter: 0 }],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  })

  const createRevision = (id: string): Revision => ({
    id,
    policyId: 'pol_1',
    rulesHash: 'hash',
    scopesHash: 'hash',
    allowlistHash: 'hash',
    manifestJws: 'jws',
    status: 'active',
    deployedAt: new Date().toISOString(),
    createdAt: new Date().toISOString()
  })

  const createRollbackRequest = (overrides: Partial<RollbackRequest> = {}): RollbackRequest => ({
    revisionId: 'rev_2',
    targetRevisionId: 'rev_1',
    confirmKeyword: 'ROLLBACK',
    webauthnCredentialId: 'cred_1',
    requestedBy: 'user_1',
    requestedAt: new Date().toISOString(),
    ...overrides
  })

  it('passes for approver with WebAuthn and keyword', () => {
    const result = validateRollbackRequest(
      createRollbackRequest(),
      createUser('approver'),
      createRevision('rev_1'),
      createRevision('rev_2')
    )
    expect(result.valid).toBe(true)
  })

  it('passes for admin with WebAuthn and keyword', () => {
    const result = validateRollbackRequest(
      createRollbackRequest(),
      createUser('admin'),
      createRevision('rev_1'),
      createRevision('rev_2')
    )
    expect(result.valid).toBe(true)
  })

  it('fails for operator role', () => {
    const result = validateRollbackRequest(
      createRollbackRequest(),
      createUser('operator'),
      createRevision('rev_1'),
      createRevision('rev_2')
    )
    expect(result.valid).toBe(false)
    expect(result.error).toContain('approver or admin')
  })

  it('fails for viewer role', () => {
    const result = validateRollbackRequest(
      createRollbackRequest(),
      createUser('viewer'),
      createRevision('rev_1'),
      createRevision('rev_2')
    )
    expect(result.valid).toBe(false)
    expect(result.error).toContain('approver or admin')
  })

  it('fails without ROLLBACK keyword', () => {
    const result = validateRollbackRequest(
      createRollbackRequest({ confirmKeyword: 'rollback' }),
      createUser('approver'),
      createRevision('rev_1'),
      createRevision('rev_2')
    )
    expect(result.valid).toBe(false)
    expect(result.error).toContain('ROLLBACK')
  })

  it('fails without WebAuthn verification (credential not registered)', () => {
    const result = validateRollbackRequest(
      createRollbackRequest({ webauthnCredentialId: 'cred_999' }),
      createUser('approver'),
      createRevision('rev_1'),
      createRevision('rev_2')
    )
    expect(result.valid).toBe(false)
    expect(result.error).toContain('credential not registered')
  })

  it('fails when target is same as current', () => {
    const result = validateRollbackRequest(
      createRollbackRequest({ targetRevisionId: 'rev_2' }),
      createUser('approver'),
      createRevision('rev_1'),
      createRevision('rev_2')
    )
    expect(result.valid).toBe(false)
    expect(result.error).toContain('same revision')
  })
})

describe('Chaos cases', () => {
  it('validateSurvivalAllowlist handles empty array', () => {
    const result = validateSurvivalAllowlist([])
    expect(result.valid).toBe(false)
    expect(result.missing).toHaveLength(4) // dns, ntp, monitoring, payment
  })

  it('validatePolicy handles missing scopes gracefully', () => {
    const policy = {
      id: 'pol_1',
      tenantId: 'tenant_1',
      name: 'Test',
      scopes: [],
      rules: [],
      allowlist: [],
      ttlSec: 3600,
      status: 'draft' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
    const result = validatePolicy(policy)
    expect(result.valid).toBe(false)
  })

  it('validateTTL handles negative values', () => {
    const result = validateTTL(-100)
    expect(result.valid).toBe(false)
  })

  it('validateTTL handles zero', () => {
    const result = validateTTL(0)
    expect(result.valid).toBe(false)
  })
})