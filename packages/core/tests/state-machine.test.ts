// wafi-react-core - State machine tests
// Exhaustive transition coverage, illegal moves rejected, guards enforced.

import { describe, it, expect } from 'vitest'
import {
  transition,
  getValidTransitions,
  isTerminalState,
  canTransitionTo,
  createRevision,
  updateRevisionStatus,
  DeploymentStatus
} from '../src/state-machine'
import type { Policy, RollbackRequest, UserRole } from '../src/types'

describe('Deployment State Machine', () => {
  // Helper to create minimal valid policy
  const createPolicy = (overrides: Partial<Policy> = {}): Policy => ({
    id: 'pol_1',
    tenantId: 'tenant_1',
    name: 'Test Policy',
    scopes: [{ id: 'scope_1', policyId: 'pol_1', name: 'site-web-prod', type: 'dns', targets: ['example.com'], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }],
    rules: [{ id: 'rule_1', policyId: 'pol_1', type: 'rpz', value: 'malicious.com', action: 'nxdomain', severity: 'high', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }],
    allowlist: [{ id: 'al_1', tenantId: 'tenant_1', type: 'domain', value: 'auth.example.com', reason: 'Auth service', source: 'git', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }],
    ttlSec: 3600,
    status: 'draft',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides
  })

  const createRollbackRequest = (overrides: Partial<RollbackRequest> = {}): RollbackRequest => ({
    revisionId: 'rev_1',
    targetRevisionId: 'rev_0',
    confirmKeyword: 'ROLLBACK',
    webauthnCredentialId: 'cred_1',
    requestedBy: 'user_1',
    requestedAt: new Date().toISOString(),
    ...overrides
  })

  describe('Valid transitions', () => {
    it('draft -> plan_fige with valid checklist', () => {
      const result = transition('draft', {
        type: 'FINALIZE_PLAN',
        payload: { checklistValidated: true, allowlistOk: true, diffSigned: true }
      })
      expect(result.success).toBe(true)
      expect(result.data).toBe('plan_fige')
    })

    it('plan_fige -> canary by approver', () => {
      const result = transition('plan_fige', {
        type: 'DEPLOY_CANARY',
        payload: { approverRole: 'approver' }
      })
      expect(result.success).toBe(true)
      expect(result.data).toBe('canary')
    })

    it('plan_fige -> canary by admin', () => {
      const result = transition('plan_fige', {
        type: 'DEPLOY_CANARY',
        payload: { approverRole: 'admin' }
      })
      expect(result.success).toBe(true)
      expect(result.data).toBe('canary')
    })

    it('canary -> active with metrics OK and approver', () => {
      const result = transition('canary', {
        type: 'PROMOTE_GLOBAL',
        payload: { metricsOk: true, approverRole: 'approver' }
      })
      expect(result.success).toBe(true)
      expect(result.data).toBe('active')
    })

    it('canary -> rolled_back via automatic rollback', () => {
      const result = transition('canary', {
        type: 'ROLLBACK',
        payload: {
          request: createRollbackRequest(),
          isApprover: true,
          webauthnVerified: true
        }
      })
      expect(result.success).toBe(true)
      expect(result.data).toBe('rolled_back')
    })

    it('canary -> rolled_back via manual rollback', () => {
      const result = transition('canary', {
        type: 'MANUAL_ROLLBACK',
        payload: {
          request: createRollbackRequest(),
          isApprover: true,
          webauthnVerified: true
        }
      })
      expect(result.success).toBe(true)
      expect(result.data).toBe('rolled_back')
    })

    it('active -> rolled_back via TTL expiry', () => {
      const result = transition('active', { type: 'TTL_EXPIRED' })
      expect(result.success).toBe(true)
      expect(result.data).toBe('rolled_back')
    })

    it('active -> rolled_back via manual rollback', () => {
      const result = transition('active', {
        type: 'MANUAL_ROLLBACK',
        payload: {
          request: createRollbackRequest(),
          isApprover: true,
          webauthnVerified: true
        }
      })
      expect(result.success).toBe(true)
      expect(result.data).toBe('rolled_back')
    })
  })

  describe('Illegal transitions (rejected)', () => {
    it('draft -> canary directly', () => {
      const result = transition('draft', {
        type: 'DEPLOY_CANARY',
        payload: { approverRole: 'approver' }
      })
      expect(result.success).toBe(false)
      expect(result.illegalTransition).toBe(true)
    })

    it('draft -> active directly', () => {
      const result = transition('draft', {
        type: 'PROMOTE_GLOBAL',
        payload: { metricsOk: true, approverRole: 'approver' }
      })
      expect(result.success).toBe(false)
      expect(result.illegalTransition).toBe(true)
    })

    it('plan_fige -> active directly', () => {
      const result = transition('plan_fige', {
        type: 'PROMOTE_GLOBAL',
        payload: { metricsOk: true, approverRole: 'approver' }
      })
      expect(result.success).toBe(false)
      expect(result.illegalTransition).toBe(true)
    })

    it('rolled_back -> any transition', () => {
      const events = [
        { type: 'FINALIZE_PLAN' as const, payload: { checklistValidated: true, allowlistOk: true, diffSigned: true } },
        { type: 'DEPLOY_CANARY' as const, payload: { approverRole: 'approver' } },
        { type: 'PROMOTE_GLOBAL' as const, payload: { metricsOk: true, approverRole: 'approver' } },
        { type: 'ROLLBACK' as const, payload: { request: createRollbackRequest(), isApprover: true, webauthnVerified: true } },
        { type: 'TTL_EXPIRED' as const },
        { type: 'MANUAL_ROLLBACK' as const, payload: { request: createRollbackRequest(), isApprover: true, webauthnVerified: true } }
      ]

      for (const event of events) {
        const result = transition('rolled_back', event)
        expect(result.success).toBe(false)
        expect(result.illegalTransition).toBe(true)
      }
    })

    it('active -> canary (no backward)', () => {
      const result = transition('active', {
        type: 'DEPLOY_CANARY',
        payload: { approverRole: 'approver' }
      })
      expect(result.success).toBe(false)
      expect(result.illegalTransition).toBe(true)
    })
  })

  describe('Guard enforcement', () => {
    it('FINALIZE_PLAN fails without checklist', () => {
      const result = transition('draft', {
        type: 'FINALIZE_PLAN',
        payload: { checklistValidated: false, allowlistOk: true, diffSigned: true }
      })
      expect(result.success).toBe(false)
      expect(result.illegalTransition).toBe(false)
      expect(result.error).toContain('Checklist not validated')
    })

    it('FINALIZE_PLAN fails without allowlist', () => {
      const result = transition('draft', {
        type: 'FINALIZE_PLAN',
        payload: { checklistValidated: true, allowlistOk: false, diffSigned: true }
      })
      expect(result.success).toBe(false)
      expect(result.error).toContain('allowlist not OK')
    })

    it('FINALIZE_PLAN fails without diff signed', () => {
      const result = transition('draft', {
        type: 'FINALIZE_PLAN',
        payload: { checklistValidated: true, allowlistOk: true, diffSigned: false }
      })
      expect(result.success).toBe(false)
      expect(result.error).toContain('diff not signed')
    })

    it('DEPLOY_CANARY fails for operator role', () => {
      const result = transition('plan_fige', {
        type: 'DEPLOY_CANARY',
        payload: { approverRole: 'operator' }
      })
      expect(result.success).toBe(false)
      expect(result.error).toContain('Only approver or admin')
    })

    it('DEPLOY_CANARY fails for viewer role', () => {
      const result = transition('plan_fige', {
        type: 'DEPLOY_CANARY',
        payload: { approverRole: 'viewer' }
      })
      expect(result.success).toBe(false)
      expect(result.error).toContain('Only approver or admin')
    })

    it('PROMOTE_GLOBAL fails without metrics OK', () => {
      const result = transition('canary', {
        type: 'PROMOTE_GLOBAL',
        payload: { metricsOk: false, approverRole: 'approver' }
      })
      expect(result.success).toBe(false)
      expect(result.error).toContain('Metrics not OK')
    })

    it('PROMOTE_GLOBAL fails for operator role', () => {
      const result = transition('canary', {
        type: 'PROMOTE_GLOBAL',
        payload: { metricsOk: true, approverRole: 'operator' }
      })
      expect(result.success).toBe(false)
      expect(result.error).toContain('insufficient role')
    })

    it('ROLLBACK fails without WebAuthn', () => {
      const result = transition('canary', {
        type: 'ROLLBACK',
        payload: {
          request: createRollbackRequest(),
          isApprover: true,
          webauthnVerified: false
        }
      })
      expect(result.success).toBe(false)
      expect(result.error).toContain('WebAuthn verification')
    })

    it('ROLLBACK fails without ROLLBACK keyword', () => {
      const result = transition('canary', {
        type: 'ROLLBACK',
        payload: {
          request: createRollbackRequest({ confirmKeyword: 'rollback' }),
          isApprover: true,
          webauthnVerified: true
        }
      })
      expect(result.success).toBe(false)
      expect(result.error).toContain('ROLLBACK keyword')
    })

    it('ROLLBACK fails for non-approver', () => {
      const result = transition('canary', {
        type: 'ROLLBACK',
        payload: {
          request: createRollbackRequest(),
          isApprover: false,
          webauthnVerified: true
        }
      })
      expect(result.success).toBe(false)
      expect(result.error).toContain('approver role')
    })
  })

  describe('Helper functions', () => {
    it('getValidTransitions returns correct events per state', () => {
      expect(getValidTransitions('draft')).toEqual(['FINALIZE_PLAN'])
      expect(getValidTransitions('plan_fige')).toEqual(['DEPLOY_CANARY'])
      expect(getValidTransitions('canary')).toContain('PROMOTE_GLOBAL')
      expect(getValidTransitions('canary')).toContain('ROLLBACK')
      expect(getValidTransitions('canary')).toContain('MANUAL_ROLLBACK')
      expect(getValidTransitions('active')).toContain('ROLLBACK')
      expect(getValidTransitions('active')).toContain('MANUAL_ROLLBACK')
      expect(getValidTransitions('active')).toContain('TTL_EXPIRED')
      expect(getValidTransitions('rolled_back')).toEqual([])
    })

    it('isTerminalState returns true only for rolled_back', () => {
      expect(isTerminalState('rolled_back')).toBe(true)
      expect(isTerminalState('active')).toBe(false)
      expect(isTerminalState('canary')).toBe(false)
      expect(isTerminalState('plan_fige')).toBe(false)
      expect(isTerminalState('draft')).toBe(false)
    })

    it('canTransitionTo works correctly', () => {
      expect(canTransitionTo('draft', 'plan_fige')).toBe(true)
      expect(canTransitionTo('draft', 'canary')).toBe(false)
      expect(canTransitionTo('plan_fige', 'canary')).toBe(true)
      expect(canTransitionTo('canary', 'active')).toBe(true)
      expect(canTransitionTo('canary', 'rolled_back')).toBe(true)
      expect(canTransitionTo('active', 'rolled_back')).toBe(true)
      expect(canTransitionTo('rolled_back', 'draft')).toBe(false)
    })

    it('createRevision creates valid revision with draft status', () => {
      const policy = createPolicy()
      const revision = createRevision(policy, 'hash1', 'hash2', 'hash3', 'jws')
      expect(revision.policyId).toBe('pol_1')
      expect(revision.status).toBe('draft')
      expect(revision.rulesHash).toBe('hash1')
      expect(revision.scopesHash).toBe('hash2')
      expect(revision.allowlistHash).toBe('hash3')
      expect(revision.manifestJws).toBe('jws')
      expect(revision.id).toMatch(/^rev_/)
    })

    it('updateRevisionStatus sets deployedAt for canary/active', () => {
      const policy = createPolicy()
      const revision = createRevision(policy, 'h1', 'h2', 'h3', 'jws')
      const updated = updateRevisionStatus(revision, 'canary')
      expect(updated.status).toBe('canary')
      expect(updated.deployedAt).toBeDefined()
      expect(updated.rolledBackAt).toBeUndefined()
    })

    it('updateRevisionStatus sets rolledBackAt for rolled_back', () => {
      const policy = createPolicy()
      const revision = createRevision(policy, 'h1', 'h2', 'h3', 'jws')
      const updated = updateRevisionStatus(revision, 'rolled_back')
      expect(updated.status).toBe('rolled_back')
      expect(updated.rolledBackAt).toBeDefined()
    })
  })
})