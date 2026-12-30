// wafi-react-core - Domain types
// Single source of truth for all domain entities.
// Branded types for type safety across boundaries.

import type { z } from 'zod'
import type {
  PolicySchema,
  ScopeSchema,
  RuleSchema,
  AllowlistEntrySchema,
  RevisionSchema,
  ManifestSchema,
  AuditEntrySchema,
  RollbackRequestSchema,
  TenantSchema,
  UserSchema,
  RoleSchema
} from './schemas'

// ============================================================================
// Branded types for compile-time safety
// ============================================================================

type Brand<T, B> = T & { readonly __brand: B }

export type TenantId = Brand<string, 'TenantId'>
export type PolicyId = Brand<string, 'PolicyId'>
export type ScopeId = Brand<string, 'ScopeId'>
export type RuleId = Brand<string, 'RuleId'>
export type AllowlistEntryId = Brand<string, 'AllowlistEntryId'>
export type RevisionId = Brand<string, 'RevisionId'>
export type ManifestId = Brand<string, 'ManifestId'>
export type AuditEntryId = Brand<string, 'AuditEntryId'>
export type UserId = Brand<string, 'UserId'>
export type RoleId = Brand<string, 'RoleId'>

// ============================================================================
// Enums / Const types
// ============================================================================

export const ScopeType = {
  DNS: 'dns',
  IP: 'ip',
  EDGE: 'edge'
} as const

export type ScopeType = (typeof ScopeType)[keyof typeof ScopeType]

export const ScopeName = {
  SITE_WEB_PROD: 'site-web-prod',
  API_GATEWAY: 'api-gateway',
  LAB_DMZ: 'lab-dmz',
  WORKSTATIONS_VRF: 'workstations-vrf'
} as const

export type ScopeName = (typeof ScopeName)[keyof typeof ScopeName]

export const RuleType = {
  RPZ: 'rpz',
  CIDR: 'cidr',
  DOH: 'doh',
  DOT: 'dot',
  GEOIP: 'geoip'
} as const

export type RuleType = (typeof RuleType)[keyof typeof RuleType]

export const RuleAction = {
  NXDOMAIN: 'nxdomain',
  DROP: 'drop',
  CHALLENGE: 'challenge',
  LOCKDOWN: 'lockdown'
} as const

export type RuleAction = (typeof RuleAction)[keyof typeof RuleAction]

export const DeploymentStatus = {
  DRAFT: 'draft',
  PLAN_FIGE: 'plan_fige',
  CANARY: 'canary',
  ACTIVE: 'active',
  ROLLED_BACK: 'rolled_back'
} as const

export type DeploymentStatus = (typeof DeploymentStatus)[keyof typeof DeploymentStatus]

export const AllowlistSource = {
  GIT: 'git',
  API: 'api'
} as const

export type AllowlistSource = (typeof AllowlistSource)[keyof typeof AllowlistSource]

export const AllowlistType = {
  DOMAIN: 'domain',
  CIDR: 'cidr',
  EXACT: 'exact'
} as const

export type AllowlistType = (typeof AllowlistType)[keyof typeof AllowlistType]

export const EdgeMode = {
  OBSERVE: 'observe',
  CHALLENGE: 'challenge',
  LOCKDOWN: 'lockdown'
} as const

export type EdgeMode = (typeof EdgeMode)[keyof typeof EdgeMode]

export const UserRole = {
  VIEWER: 'viewer',
  OPERATOR: 'operator',
  APPROVER: 'approver',
  ADMIN: 'admin'
} as const

export type UserRole = (typeof UserRole)[keyof typeof UserRole]

export const AuditAction = {
  CREATE_POLICY: 'create_policy',
  UPDATE_POLICY: 'update_policy',
  DELETE_POLICY: 'delete_policy',
  CREATE_REVISION: 'create_revision',
  DEPLOY_CANARY: 'deploy_canary',
  PROMOTE_GLOBAL: 'promote_global',
  ROLLBACK: 'rollback',
  CREATE_ALLOWLIST: 'create_allowlist',
  UPDATE_ALLOWLIST: 'update_allowlist',
  DELETE_ALLOWLIST: 'delete_allowlist',
  WEB_AUTHN_VERIFY: 'webauthn_verify'
} as const

export type AuditAction = (typeof AuditAction)[keyof typeof AuditAction]

// ============================================================================
// Domain entities (inferred from Zod schemas)
// ============================================================================

export type Tenant = z.infer<typeof TenantSchema>
export type Policy = z.infer<typeof PolicySchema>
export type Scope = z.infer<typeof ScopeSchema>
export type Rule = z.infer<typeof RuleSchema>
export type AllowlistEntry = z.infer<typeof AllowlistEntrySchema>
export type Revision = z.infer<typeof RevisionSchema>
export type Manifest = z.infer<typeof ManifestSchema>
export type AuditEntry = z.infer<typeof AuditEntrySchema>
export type RollbackRequest = z.infer<typeof RollbackRequestSchema>
export type User = z.infer<typeof UserSchema>
export type Role = z.infer<typeof RoleSchema>

// ============================================================================
// Input/Output types for boundaries (API, SDK, CLI)
// ============================================================================

export interface CreatePolicyInput {
  readonly name: string
  readonly scopes: readonly CreateScopeInput[]
  readonly rules: readonly CreateRuleInput[]
  readonly allowlist: readonly CreateAllowlistEntryInput[]
  readonly ttlSec: number
}

export interface CreateScopeInput {
  readonly name: ScopeName
  readonly type: ScopeType
  readonly targets: readonly string[]
  readonly metadata?: Record<string, unknown>
}

export interface CreateRuleInput {
  readonly type: RuleType
  readonly value: string
  readonly action: RuleAction
  readonly severity: 'low' | 'medium' | 'high' | 'critical'
}

export interface CreateAllowlistEntryInput {
  readonly type: AllowlistType
  readonly value: string
  readonly reason: string
  readonly source: AllowlistSource
  readonly expiresAt?: string // ISO 8601
}

export interface DiffResult {
  readonly added: readonly Rule[]
  readonly removed: readonly Rule[]
  readonly modified: readonly { readonly before: Rule; readonly after: Rule }[]
  readonly sharedDomains: readonly string[]
  readonly cdnDomains: readonly string[]
}

export interface SimulationResult {
  readonly matched: boolean
  readonly ruleId?: RuleId
  readonly action?: RuleAction
  readonly wouldBlock: boolean
}

export interface SparklinePoint {
  readonly timestamp: string // ISO 8601
  readonly blockedCount: number
  readonly nxdomainCount: number
  readonly httpErrors: number
  readonly latencyP50: number
  readonly latencyP95: number
  readonly falsePositiveEstimate: number
}

export interface ManifestPayload {
  readonly revisionId: RevisionId
  readonly tenantId: TenantId
  readonly scopes: readonly string[]
  readonly rulesHash: string
  readonly issuedAt: string // ISO 8601
  readonly expiresAt: string // ISO 8601
  readonly nonce: string
}