// wafi-react-core - Deployment state machine
// Pure functions, no side effects. Exhaustive transitions, illegal moves rejected.

import type {
  DeploymentStatus,
  Revision,
  Policy,
  RollbackRequest,
  UserRole
} from './types'
import { DeploymentStatus as DS } from './types'

// ============================================================================
// Transition result
// ============================================================================

export interface TransitionResult<T> {
  readonly success: boolean
  readonly data?: T
  readonly error?: string
  readonly illegalTransition?: boolean
}

export function ok<T>(data: T): TransitionResult<T> {
  return { success: true, data }
}

export function err(error: string, illegalTransition = false): TransitionResult<never> {
  return { success: false, error, illegalTransition }
}

// ============================================================================
// State machine definition
// ============================================================================

type State = DeploymentStatus

type Event =
  | { type: 'FINALIZE_PLAN'; payload: { checklistValidated: boolean; allowlistOk: boolean; diffSigned: boolean } }
  | { type: 'DEPLOY_CANARY'; payload: { approverRole: UserRole } }
  | { type: 'PROMOTE_GLOBAL'; payload: { metricsOk: boolean; approverRole: UserRole } }
  | { type: 'ROLLBACK'; payload: { request: RollbackRequest; isApprover: boolean; webauthnVerified: boolean } }
  | { type: 'TTL_EXPIRED' }
  | { type: 'MANUAL_ROLLBACK'; payload: { request: RollbackRequest; isApprover: boolean; webauthnVerified: boolean } }

// Valid transitions: fromState -> event.type -> toState
const TRANSITIONS: Record<State, Record<Event['type'], State | null>> = {
  draft: {
    FINALIZE_PLAN: 'plan_fige',
    DEPLOY_CANARY: null,
    PROMOTE_GLOBAL: null,
    ROLLBACK: null,
    TTL_EXPIRED: null,
    MANUAL_ROLLBACK: null
  },
  plan_fige: {
    FINALIZE_PLAN: null,
    DEPLOY_CANARY: 'canary',
    PROMOTE_GLOBAL: null,
    ROLLBACK: null,
    TTL_EXPIRED: null,
    MANUAL_ROLLBACK: null
  },
  canary: {
    FINALIZE_PLAN: null,
    DEPLOY_CANARY: null,
    PROMOTE_GLOBAL: 'active',
    ROLLBACK: 'rolled_back',
    TTL_EXPIRED: null,
    MANUAL_ROLLBACK: 'rolled_back'
  },
  active: {
    FINALIZE_PLAN: null,
    DEPLOY_CANARY: null,
    PROMOTE_GLOBAL: null,
    ROLLBACK: 'rolled_back',
    TTL_EXPIRED: 'rolled_back',
    MANUAL_ROLLBACK: 'rolled_back'
  },
  rolled_back: {
    FINALIZE_PLAN: null,
    DEPLOY_CANARY: null,
    PROMOTE_GLOBAL: null,
    ROLLBACK: null,
    TTL_EXPIRED: null,
    MANUAL_ROLLBACK: null
  }
}

// ============================================================================
// Guards
// ============================================================================

function canFinalizePlan(payload: Event & { type: 'FINALIZE_PLAN' }): boolean {
  return payload.payload.checklistValidated && payload.payload.allowlistOk && payload.payload.diffSigned
}

function canDeployCanary(payload: Event & { type: 'DEPLOY_CANARY' }): boolean {
  return payload.payload.approverRole === 'approver' || payload.payload.approverRole === 'admin'
}

function canPromoteGlobal(payload: Event & { type: 'PROMOTE_GLOBAL' }): boolean {
  return payload.payload.metricsOk && (payload.payload.approverRole === 'approver' || payload.payload.approverRole === 'admin')
}

function canRollback(payload: Event & { type: 'ROLLBACK' | 'MANUAL_ROLLBACK' }): boolean {
  return payload.payload.isApprover && payload.payload.webauthnVerified && payload.payload.request.confirmKeyword === 'ROLLBACK'
}

// ============================================================================
// Public API
// ============================================================================

export function transition(state: State, event: Event): TransitionResult<State> {
  const nextState = TRANSITIONS[state]?.[event.type]

  if (nextState === null) {
    return err(`Illegal transition: ${state} --${event.type}--> ?`, true)
  }

  if (nextState === undefined) {
    return err(`Unknown state: ${state}`, true)
  }

  // Guard checks
  switch (event.type) {
    case 'FINALIZE_PLAN':
      if (!canFinalizePlan(event)) {
        return err('Checklist not validated, allowlist not OK, or diff not signed', false)
      }
      break
    case 'DEPLOY_CANARY':
      if (!canDeployCanary(event)) {
        return err('Only approver or admin can deploy to canary', false)
      }
      break
    case 'PROMOTE_GLOBAL':
      if (!canPromoteGlobal(event)) {
        return err('Metrics not OK or insufficient role for global promotion', false)
      }
      break
    case 'ROLLBACK':
    case 'MANUAL_ROLLBACK':
      if (!canRollback(event)) {
        return err('Rollback requires approver role, WebAuthn verification, and ROLLBACK keyword', false)
      }
      break
    case 'TTL_EXPIRED':
      // Automatic, no guard
      break
  }

  return ok(nextState)
}

// ============================================================================
// Helpers for UI/API
// ============================================================================

export function getValidTransitions(state: State): Event['type'][] {
  return Object.entries(TRANSITIONS[state])
    .filter(([, to]) => to !== null)
    .map(([event]) => event as Event['type'])
}

export function isTerminalState(state: State): boolean {
  return state === 'rolled_back'
}

export function canTransitionTo(state: State, target: State): boolean {
  const validEvents = getValidTransitions(state)
  return validEvents.some(event => TRANSITIONS[state][event] === target)
}

// ============================================================================
// Revision helpers
// ============================================================================

export function createRevision(
  policy: Policy,
  rulesHash: string,
  scopesHash: string,
  allowlistHash: string,
  manifestJws: string
): Revision {
  return {
    id: `rev_${crypto.randomUUID()}` as any,
    policyId: policy.id,
    rulesHash,
    scopesHash,
    allowlistHash,
    manifestJws,
    status: 'draft',
    createdAt: new Date().toISOString()
  }
}

export function updateRevisionStatus(revision: Revision, status: DeploymentStatus, timestamp?: Date): Revision {
  const now = (timestamp || new Date()).toISOString()
  const updates: Partial<Revision> = { status }

  if (status === 'canary' || status === 'active') {
    updates.deployedAt = now
  }
  if (status === 'rolled_back') {
    updates.rolledBackAt = now
  }

  return { ...revision, ...updates }
}

// ============================================================================
// TTL helpers
// ============================================================================

export function isTTLExpired(revision: Revision, now = new Date()): boolean {
  if (!revision.deployedAt) return false
  // TTL is encoded in manifest expiresAt, but we can also check deployedAt + ttlSec
  // For simplicity, the agent checks manifest.expiresAt
  return false // Placeholder - actual check uses manifest
}

export function calculateExpiresAt(ttlSec: number, from = new Date()): string {
  return new Date(from.getTime() + ttlSec * 1000).toISOString()
}