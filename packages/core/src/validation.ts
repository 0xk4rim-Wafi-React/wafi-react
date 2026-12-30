// wafi-react-core - Business validation logic
// Pure functions. All guardrails: survival allowlist, JWS signature, TTL bounds, double confirmation.

import type {
  Policy,
  AllowlistEntry,
  Manifest,
  ManifestPayload,
  Revision,
  RollbackRequest,
  User,
  UserRole,
  TenantId,
  RevisionId
} from './types'
import { AllowlistType, AllowlistSource, RuleAction, ScopeName } from './types'

// ============================================================================
// Survival Allowlist Validation
// ============================================================================

/**
 * Critical service types that MUST be in the survival allowlist.
 * Fail-closed: if any is missing, validation fails.
 */
const CRITICAL_ALLOWLIST_TYPES = [
  { type: AllowlistType.DOMAIN, pattern: /auth|login|sso|identity/i, description: 'Authentication/Identity' },
  { type: AllowlistType.DOMAIN, pattern: /ntp|time/i, description: 'NTP/Time sync' },
  { type: AllowlistType.DOMAIN, pattern: /monitor|metric|prometheus|grafana|datadog|alert/i, description: 'Monitoring/Alerting' },
  { type: AllowlistType.DOMAIN, pattern: /payment|billing|stripe|paypal|adyen/i, description: 'Payment/Finance' }
] as const

export interface AllowlistValidationResult {
  readonly valid: boolean
  readonly missing: readonly { readonly description: string; readonly pattern: RegExp }[]
  readonly present: readonly AllowlistEntry[]
}

export function validateSurvivalAllowlist(allowlist: readonly AllowlistEntry[]): AllowlistValidationResult {
  const present = allowlist.filter(e => !e.expiresAt || new Date(e.expiresAt) > new Date())

  const missing = CRITICAL_ALLOWLIST_TYPES.filter(critical => {
    return !present.some(entry => {
      if (entry.type !== critical.type) return false
      if (entry.type === AllowlistType.DOMAIN) {
        return critical.pattern.test(entry.value)
      }
      return false
    })
  })

  return {
    valid: missing.length === 0,
    missing: missing.map(m => ({ description: m.description, pattern: m.pattern })),
    present
  }
}

/**
 * Validates that a policy has at least one survival allowlist entry per critical type.
 * This is a HARD requirement - no exceptions.
 */
export function validatePolicyAllowlist(policy: Policy): AllowlistValidationResult {
  return validateSurvivalAllowlist(policy.allowlist)
}

// ============================================================================
// TTL Validation
// ============================================================================

export const TTL_BOUNDS = {
  MIN: 300,      // 5 minutes
  MAX: 86400,    // 24 hours
  DEFAULT: 3600  // 1 hour
} as const

export function validateTTL(ttlSec: number): { valid: boolean; error?: string } {
  if (!Number.isInteger(ttlSec)) {
    return { valid: false, error: 'TTL must be an integer number of seconds' }
  }
  if (ttlSec < TTL_BOUNDS.MIN) {
    return { valid: false, error: `TTL must be at least ${TTL_BOUNDS.MIN} seconds (5 minutes)` }
  }
  if (ttlSec > TTL_BOUNDS.MAX) {
    return { valid: false, error: `TTL must be at most ${TTL_BOUNDS.MAX} seconds (24 hours)` }
  }
  return { valid: true }
}

// ============================================================================
// Manifest & JWS Validation
// ============================================================================

export interface JWSHeader {
  readonly alg: 'EdDSA'
  readonly kid: string
  readonly typ: 'JWT'
  readonly crit?: readonly string[]
}

export interface JWSPayload extends ManifestPayload {
  readonly iss: string // urn:wafi-react:policy
  readonly aud: string // tenantId
  readonly jti: string // manifest ID
}

export interface SignedManifest {
  readonly manifestJws: string
  readonly revisionId: RevisionId
  readonly tenantId: TenantId
  readonly scopes: readonly string[]
  readonly rulesHash: string
  readonly issuedAt: string
  readonly expiresAt: string
  readonly nonce: string
}

// base64url decode helper (works in Node.js and browsers)
function base64UrlDecode(str: string): Uint8Array {
  // Add padding if needed
  const padded = str + '='.repeat((4 - (str.length % 4)) % 4)
  // Replace base64url chars
  const base64 = padded.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

export function parseJWS(jws: string): { header: JWSHeader; payload: JWSPayload; signature: Uint8Array } | null {
  try {
    const parts = jws.split('.')
    if (parts.length !== 3) return null

    const header = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[0]!)))
    const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[1]!)))
    const signature = base64UrlDecode(parts[2]!)

    return { header, payload, signature }
  } catch {
    return null
  }
}

export function validateManifestSignature(
  manifest: SignedManifest,
  publicKey: CryptoKey, // Ed25519 public key as CryptoKey
  now = new Date()
): Promise<{ valid: boolean; error?: string }> {
  return (async () => {
    const parsed = parseJWS(manifest.manifestJws)
    if (!parsed) {
      return { valid: false, error: 'Invalid JWS format' }
    }

    const { header, payload, signature } = parsed

    // Verify header
    if (header.alg !== 'EdDSA') {
      return { valid: false, error: 'Algorithm must be EdDSA (Ed25519)' }
    }
    if (!header.kid) {
      return { valid: false, error: 'Missing kid (key ID) in JWS header' }
    }
    if (header.typ !== 'JWT') {
      return { valid: false, error: 'JWS typ must be JWT' }
    }

    // Verify payload matches manifest
    if (payload.revisionId !== manifest.revisionId) {
      return { valid: false, error: 'Manifest revisionId mismatch' }
    }
    if (payload.tenantId !== manifest.tenantId) {
      return { valid: false, error: 'Manifest tenantId mismatch' }
    }
    if (payload.rulesHash !== manifest.rulesHash) {
      return { valid: false, error: 'Manifest rulesHash mismatch' }
    }

    // Verify time bounds
    const issuedAt = new Date(payload.issuedAt)
    const expiresAt = new Date(payload.expiresAt)

    if (issuedAt > now) {
      return { valid: false, error: 'Manifest not yet valid (issuedAt in future)' }
    }
    if (expiresAt <= now) {
      return { valid: false, error: 'Manifest expired' }
    }

    // Verify signature (Ed25519)
    const signingInput = `${manifest.manifestJws.split('.')[0]}.${manifest.manifestJws.split('.')[1]}`
    const valid = await crypto.subtle.verify(
      { name: 'Ed25519' },
      publicKey,
      signature.buffer as ArrayBuffer, // Cast to ArrayBuffer
      new TextEncoder().encode(signingInput)
    )

    return { valid }
  })()
}

// ============================================================================
// Key rotation & grace period
// ============================================================================

export const KEY_ROTATION_GRACE_PERIOD_MS = 24 * 60 * 60 * 1000 // 24 hours

export interface KeyInfo {
  readonly kid: string
  readonly publicKey: Uint8Array
  readonly createdAt: Date
  readonly revokedAt?: Date
}

export function isKeyValid(key: KeyInfo, now = new Date()): boolean {
  if (key.revokedAt && key.revokedAt <= now) {
    // Allow grace period after revocation
    return now.getTime() - key.revokedAt.getTime() < KEY_ROTATION_GRACE_PERIOD_MS
  }
  return true
}

export function getValidKeys(keys: readonly KeyInfo[], now = new Date()): KeyInfo[] {
  return keys.filter(k => isKeyValid(k, now))
}

// ============================================================================
// Rollback Validation
// ============================================================================

export function validateRollbackRequest(
  request: RollbackRequest,
  requester: User,
  targetRevision: Revision,
  currentRevision: Revision
): { valid: boolean; error?: string } {
  // Must be approver or admin
  if (requester.role !== 'approver' && requester.role !== 'admin') {
    return { valid: false, error: 'Only approver or admin can request rollback' }
  }

  // Confirm keyword
  if (request.confirmKeyword !== 'ROLLBACK') {
    return { valid: false, error: 'Confirmation keyword must be ROLLBACK' }
  }

  // Target must be the previous revision (N-1)
  // In practice, we'd check revision chain. For now, just validate structure.
  if (request.targetRevisionId === request.revisionId) {
    return { valid: false, error: 'Cannot rollback to same revision' }
  }

  // WebAuthn credential must belong to requester
  const hasCredential = requester.webauthnCredentials.some(c => c.id === request.webauthnCredentialId)
  if (!hasCredential) {
    return { valid: false, error: 'WebAuthn credential not registered to requester' }
  }

  return { valid: true }
}

// ============================================================================
// Policy Validation (comprehensive)
// ============================================================================

export interface PolicyValidationResult {
  readonly valid: boolean
  readonly errors: readonly string[]
  readonly warnings: readonly string[]
}

export function validatePolicy(policy: Policy): PolicyValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  // Survival allowlist
  const allowlistResult = validatePolicyAllowlist(policy)
  if (!allowlistResult.valid) {
    errors.push(
      `Survival allowlist missing critical entries: ${allowlistResult.missing.map(m => m.description).join(', ')}`
    )
  }

  // TTL bounds
  const ttlResult = validateTTL(policy.ttlSec)
  if (!ttlResult.valid) {
    errors.push(ttlResult.error!)
  }

  // At least one scope of each type? No - policy can be DNS-only, IP-only, etc.
  // But must have at least one scope (enforced by schema)

  // Rules must have at least one blocking rule for active threats
  const hasBlockingRule = policy.rules.some(r => r.action === 'nxdomain' || r.action === 'drop')
  if (!hasBlockingRule) {
    warnings.push('Policy has no blocking rules (nxdomain/drop) - only observe/challenge/lockdown')
  }

  // Scopes must match rule types (e.g., RPZ rules need DNS scopes)
  const hasDnsScope = policy.scopes.some(s => s.type === 'dns')
  const hasRpzRule = policy.rules.some(r => r.type === 'rpz')
  if (hasRpzRule && !hasDnsScope) {
    errors.push('RPZ rules require at least one DNS scope')
  }

  const hasIpScope = policy.scopes.some(s => s.type === 'ip')
  const hasCidrRule = policy.rules.some(r => r.type === 'cidr')
  if (hasCidrRule && !hasIpScope) {
    errors.push('CIDR rules require at least one IP scope')
  }

  const hasEdgeScope = policy.scopes.some(s => s.type === 'edge')
  const hasEdgeRule = policy.rules.some(r => r.action === 'challenge' || r.action === 'lockdown')
  if (hasEdgeRule && !hasEdgeScope) {
    errors.push('Challenge/Lockdown rules require at least one Edge scope')
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  }
}

// ============================================================================
// Revision chain validation
// ============================================================================

export function validateRevisionChain(
  revisions: readonly Revision[],
  currentRevisionId: string
): { valid: boolean; error?: string } {
  const current = revisions.find(r => r.id === currentRevisionId)
  if (!current) {
    return { valid: false, error: 'Current revision not found in chain' }
  }

  // Check hashes form a chain (each revision references previous)
  // For now, just verify current revision has valid status
  if (current.status === 'draft') {
    return { valid: false, error: 'Current revision is still in draft' }
  }

  return { valid: true }
}