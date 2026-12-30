// wafi-react-core - Zod schemas for validation & serialization
// Single source of truth for all domain validation.
// All runtime validation goes through these schemas.

import { z } from 'zod'
import type {
  TenantId,
  PolicyId,
  ScopeId,
  RuleId,
  AllowlistEntryId,
  RevisionId,
  ManifestId,
  AuditEntryId,
  UserId,
  RoleId,
  ScopeType,
  ScopeName,
  RuleType,
  RuleAction,
  DeploymentStatus,
  AllowlistSource,
  AllowlistType,
  EdgeMode,
  UserRole,
  AuditAction
} from './types'

// ============================================================================
// Branded string helpers
// ============================================================================

const brandedString = <T extends string>(brand: T) =>
  z.string().min(1).brand<typeof brand>()

const TenantIdSchema = brandedString('TenantId')
const PolicyIdSchema = brandedString('PolicyId')
const ScopeIdSchema = brandedString('ScopeId')
const RuleIdSchema = brandedString('RuleId')
const AllowlistEntryIdSchema = brandedString('AllowlistEntryId')
const RevisionIdSchema = brandedString('RevisionId')
const ManifestIdSchema = brandedString('ManifestId')
const AuditEntryIdSchema = brandedString('AuditEntryId')
const UserIdSchema = brandedString('UserId')
const RoleIdSchema = brandedString('RoleId')

// ============================================================================
// Enum schemas
// ============================================================================

const ScopeTypeSchema = z.enum(['dns', 'ip', 'edge'])
const ScopeNameSchema = z.enum(['site-web-prod', 'api-gateway', 'lab-dmz', 'workstations-vrf'])
const RuleTypeSchema = z.enum(['rpz', 'cidr', 'doh', 'dot', 'geoip'])
const RuleActionSchema = z.enum(['nxdomain', 'drop', 'challenge', 'lockdown'])
const DeploymentStatusSchema = z.enum(['draft', 'plan_fige', 'canary', 'active', 'rolled_back'])
const AllowlistSourceSchema = z.enum(['git', 'api'])
const AllowlistTypeSchema = z.enum(['domain', 'cidr', 'exact'])
const EdgeModeSchema = z.enum(['observe', 'challenge', 'lockdown'])
const UserRoleSchema = z.enum(['viewer', 'operator', 'approver', 'admin'])
const AuditActionSchema = z.enum([
  'create_policy',
  'update_policy',
  'delete_policy',
  'create_revision',
  'deploy_canary',
  'promote_global',
  'rollback',
  'create_allowlist',
  'update_allowlist',
  'delete_allowlist',
  'webauthn_verify'
])

// ============================================================================
// Core entity schemas
// ============================================================================

export const TenantSchema = z.object({
  id: TenantIdSchema,
  name: z.string().min(1).max(100),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
})

export const ScopeSchema = z.object({
  id: ScopeIdSchema,
  policyId: PolicyIdSchema,
  name: ScopeNameSchema,
  type: ScopeTypeSchema,
  targets: z.array(z.string().min(1)).min(1),
  metadata: z.record(z.unknown()).optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
})

export const RuleSchema = z.object({
  id: RuleIdSchema,
  policyId: PolicyIdSchema,
  type: RuleTypeSchema,
  value: z.string().min(1),
  action: RuleActionSchema,
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
})

export const AllowlistEntrySchema = z.object({
  id: AllowlistEntryIdSchema,
  tenantId: TenantIdSchema,
  type: AllowlistTypeSchema,
  value: z.string().min(1),
  reason: z.string().min(1).max(500),
  source: AllowlistSourceSchema,
  expiresAt: z.string().datetime().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
})

export const PolicySchema = z.object({
  id: PolicyIdSchema,
  tenantId: TenantIdSchema,
  name: z.string().min(1).max(200),
  scopes: z.array(ScopeSchema).min(1),
  rules: z.array(RuleSchema).min(1),
  allowlist: z.array(AllowlistEntrySchema).min(1), // Survival allowlist: at least 1 entry
  ttlSec: z.number().int().min(300).max(86400), // 5min - 24h
  status: DeploymentStatusSchema,
  currentRevisionId: RevisionIdSchema.optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
})

export const RevisionSchema = z.object({
  id: RevisionIdSchema,
  policyId: PolicyIdSchema,
  rulesHash: z.string().length(64), // SHA-256 hex
  scopesHash: z.string().length(64),
  allowlistHash: z.string().length(64),
  manifestJws: z.string().min(1), // JWS compact serialization
  status: DeploymentStatusSchema,
  deployedAt: z.string().datetime().optional(),
  rolledBackAt: z.string().datetime().optional(),
  createdAt: z.string().datetime()
})

export const ManifestSchema = z.object({
  id: ManifestIdSchema,
  revisionId: RevisionIdSchema,
  tenantId: TenantIdSchema,
  scopes: z.array(z.string().min(1)).min(1),
  rulesHash: z.string().length(64),
  issuedAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
  nonce: z.string().min(32).max(64)
})

export const AuditEntrySchema = z.object({
  id: AuditEntryIdSchema,
  tenantId: TenantIdSchema,
  revisionId: RevisionIdSchema.optional(),
  actorId: UserIdSchema,
  actorRole: UserRoleSchema,
  action: AuditActionSchema,
  diff: z.unknown().optional(), // JSON diff, structure varies by action
  metadata: z.record(z.unknown()).optional(),
  timestamp: z.string().datetime()
})

export const RollbackRequestSchema = z.object({
  revisionId: RevisionIdSchema,
  targetRevisionId: RevisionIdSchema, // The revision to rollback to (N-1)
  confirmKeyword: z.literal('ROLLBACK'),
  webauthnCredentialId: z.string().min(1), // Credential ID of approver
  requestedBy: UserIdSchema,
  requestedAt: z.string().datetime()
})

export const UserSchema = z.object({
  id: UserIdSchema,
  tenantId: TenantIdSchema,
  email: z.string().email(),
  name: z.string().min(1).max(100),
  role: UserRoleSchema,
  webauthnCredentials: z.array(z.object({
    id: z.string().min(1),
    publicKey: z.string().min(1),
    counter: z.number().int().nonnegative()
  })).default([]),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
})

export const RoleSchema = z.object({
  id: RoleIdSchema,
  name: UserRoleSchema,
  permissions: z.array(z.string()).min(1)
})

// ============================================================================
// Input schemas (for API boundaries)
// ============================================================================

export const CreateScopeInputSchema = z.object({
  name: ScopeNameSchema,
  type: ScopeTypeSchema,
  targets: z.array(z.string().min(1)).min(1),
  metadata: z.record(z.unknown()).optional()
})

export const CreateRuleInputSchema = z.object({
  type: RuleTypeSchema,
  value: z.string().min(1),
  action: RuleActionSchema,
  severity: z.enum(['low', 'medium', 'high', 'critical'])
})

export const CreateAllowlistEntryInputSchema = z.object({
  type: AllowlistTypeSchema,
  value: z.string().min(1),
  reason: z.string().min(1).max(500),
  source: AllowlistSourceSchema,
  expiresAt: z.string().datetime().optional()
})

export const CreatePolicyInputSchema = z.object({
  name: z.string().min(1).max(200),
  scopes: z.array(CreateScopeInputSchema).min(1),
  rules: z.array(CreateRuleInputSchema).min(1),
  allowlist: z.array(CreateAllowlistEntryInputSchema).min(1), // At least 1 survival entry
  ttlSec: z.number().int().min(300).max(86400)
})

export const DiffResultSchema = z.object({
  added: z.array(RuleSchema),
  removed: z.array(RuleSchema),
  modified: z.array(z.object({
    before: RuleSchema,
    after: RuleSchema
  })),
  sharedDomains: z.array(z.string()),
  cdnDomains: z.array(z.string())
})

export const SimulationResultSchema = z.object({
  matched: z.boolean(),
  ruleId: RuleIdSchema.optional(),
  action: RuleActionSchema.optional(),
  wouldBlock: z.boolean()
})

export const SparklinePointSchema = z.object({
  timestamp: z.string().datetime(),
  blockedCount: z.number().int().nonnegative(),
  nxdomainCount: z.number().int().nonnegative(),
  httpErrors: z.number().int().nonnegative(),
  latencyP50: z.number().nonnegative(),
  latencyP95: z.number().nonnegative(),
  falsePositiveEstimate: z.number().nonnegative()
})

export const ManifestPayloadSchema = z.object({
  revisionId: RevisionIdSchema,
  tenantId: TenantIdSchema,
  scopes: z.array(z.string().min(1)).min(1),
  rulesHash: z.string().length(64),
  issuedAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
  nonce: z.string().min(32).max(64)
})

// ============================================================================
// Type exports (inferred from schemas)
// ============================================================================

// Types are exported from ./types.ts - this module only exports schemas