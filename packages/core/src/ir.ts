// wafi-react-core - Intermediate Representation (IR)
// Canonical representation of a compiled policy.
// Same input → same IR → same artifact hash (deterministic).

import type { Scope, Rule, AllowlistEntry } from './types'

// ============================================================================
// IR Types - Canonical, sorted, normalized
// ============================================================================

export interface IRPolicy {
  version: 1
  tenantId: string
  policyId: string
  revisionId: string
  scopes: IRScope[]
  rules: IRRule[]
  allowlist: IRAllowlistEntry[]
  compiledAt: string // ISO8601, fixed for reproducibility
}

export interface IRScope {
  name: string
  type: 'dns' | 'ip' | 'edge'
  targets: string[] // sorted, deduped, normalized
}

export interface IRRule {
  type: 'rpz' | 'cidr' | 'doh' | 'dot' | 'geoip'
  value: string // normalized (lowercase, no trailing dot for domains)
  action: 'nxdomain' | 'drop' | 'challenge' | 'lockdown'
  severity: 'low' | 'medium' | 'high' | 'critical'
}

export interface IRAllowlistEntry {
  type: 'domain' | 'cidr' | 'exact'
  value: string // normalized
  reason: string
  source: 'git' | 'api'
  expiresAt?: string // ISO8601 or undefined
}

// ============================================================================
// Compilation: Intent (Policy) → IR
// Deterministic: sorts, normalizes, dedupes
// ============================================================================

export function compileToIR(
  tenantId: string,
  policyId: string,
  revisionId: string,
  scopes: Scope[],
  rules: Rule[],
  allowlist: AllowlistEntry[],
  compiledAt: string = new Date('2024-01-01T00:00:00.000Z').toISOString() // Fixed for determinism in tests
): IRPolicy {
  return {
    version: 1,
    tenantId,
    policyId,
    revisionId,
    scopes: compileScopes(scopes),
    rules: compileRules(rules),
    allowlist: compileAllowlist(allowlist),
    compiledAt
  }
}

function compileScopes(scopes: Scope[]): IRScope[] {
  // Sort by name for determinism
  const sorted = [...scopes].sort((a, b) => a.name.localeCompare(b.name))

  return sorted.map(scope => ({
    name: scope.name,
    type: scope.type,
    targets: [...new Set(scope.targets.map(normalizeTarget))].sort()
  }))
}

function compileRules(rules: Rule[]): IRRule[] {
  // Sort by: type, value, action, severity for determinism
  const sorted = [...rules].sort((a, b) => {
    const cmp = a.type.localeCompare(b.type)
    if (cmp !== 0) return cmp
    const cmp2 = normalizeRuleValue(a.value, a.type).localeCompare(normalizeRuleValue(b.value, b.type))
    if (cmp2 !== 0) return cmp2
    const cmp3 = a.action.localeCompare(b.action)
    if (cmp3 !== 0) return cmp3
    return a.severity.localeCompare(b.severity)
  })

  return sorted.map(rule => ({
    type: rule.type,
    value: normalizeRuleValue(rule.value, rule.type),
    action: rule.action,
    severity: rule.severity
  }))
}

function compileAllowlist(allowlist: AllowlistEntry[]): IRAllowlistEntry[] {
  // Sort by type, then value
  const sorted = [...allowlist].sort((a, b) => {
    const cmp = a.type.localeCompare(b.type)
    if (cmp !== 0) return cmp
    return normalizeAllowlistValue(a.value, a.type).localeCompare(normalizeAllowlistValue(b.value, b.type))
  })

  // Deduplicate by (type, value) - keep first occurrence (which has highest priority due to sort)
  const seen = new Set<string>()
  const deduped: IRAllowlistEntry[] = []
  for (const entry of sorted) {
    const key = entry.type + ':' + normalizeAllowlistValue(entry.value, entry.type)
    if (!seen.has(key)) {
      seen.add(key)
      deduped.push({
        type: entry.type,
        value: normalizeAllowlistValue(entry.value, entry.type),
        reason: entry.reason,
        source: entry.source,
        expiresAt: entry.expiresAt
      })
    }
  }

  return deduped
}

// ============================================================================
// Normalization functions (pure, deterministic)
// ============================================================================

function normalizeTarget(target: string): string {
  // For DNS targets: lowercase, remove trailing dot
  // For IP/CIDR: keep as-is (validation happens elsewhere)
  return target.toLowerCase().replace(/\.$/, '')
}

function normalizeRuleValue(value: string, type: IRRule['type']): string {
  switch (type) {
    case 'rpz':
    case 'doh':
    case 'dot':
      // Domain patterns: lowercase, remove trailing dot, ensure leading *. for wildcards
      const normalized = value.toLowerCase().replace(/\.$/, '')
      if (normalized.startsWith('*.')) return normalized
      if (normalized.includes('*')) return normalized // Custom pattern
      return normalized // Exact domain
    case 'cidr':
      // CIDR: keep as-is (validation ensures format)
      return value
    case 'geoip':
      // Country code: uppercase
      return value.toUpperCase()
    default:
      return value
  }
}

function normalizeAllowlistValue(value: string, type: IRAllowlistEntry['type']): string {
  switch (type) {
    case 'domain':
      return value.toLowerCase().replace(/\.$/, '')
    case 'cidr':
      return value // Keep CIDR as-is
    case 'exact':
      return value.toLowerCase().replace(/\.$/, '')
    default:
      return value
  }
}

// ============================================================================
// IR Hashing - The source of truth for rules_hash in manifest
// ============================================================================

export async function hashIR(policy: IRPolicy): Promise<string> {
  // Canonical JSON: sorted keys, no whitespace
  const canonical = JSON.stringify(policy, Object.keys(policy).sort())
  const encoder = new TextEncoder()
  const data = encoder.encode(canonical)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return 'sha256:' + hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}

// ============================================================================
// IR Validation
// ============================================================================

export interface IRValidationResult {
  valid: boolean
  errors: string[]
}

export function validateIR(policy: IRPolicy): IRValidationResult {
  const errors: string[] = []

  if (policy.version !== 1) {
    errors.push('Unsupported IR version')
  }

  if (!policy.tenantId || !policy.policyId || !policy.revisionId) {
    errors.push('Missing required identifiers')
  }

  // Check scopes
  const scopeNames = new Set<string>()
  for (const scope of policy.scopes) {
    if (scopeNames.has(scope.name)) {
      errors.push(`Duplicate scope name: ${scope.name}`)
    }
    scopeNames.add(scope.name)
    if (scope.targets.length === 0) {
      errors.push(`Scope ${scope.name} has no targets`)
    }
  }

  // Check rules
  for (const rule of policy.rules) {
    if (rule.type === 'rpz' && rule.action !== 'nxdomain' && rule.action !== 'drop') {
      errors.push(`RPZ rule only supports nxdomain/drop actions, got ${rule.action}`)
    }
  }

  // Check allowlist has survival types
  const survivalTypes = new Set(['dns', 'ntp', 'monitoring', 'payment'])
  const presentTypes = new Set<string>()
  for (const entry of policy.allowlist) {
    if (entry.type === 'domain') {
      // Infer type from domain pattern or reason
      const reason = entry.reason.toLowerCase()
      if (reason.includes('dns') || reason.includes('resolver')) presentTypes.add('dns')
      if (reason.includes('ntp') || reason.includes('time')) presentTypes.add('ntp')
      if (reason.includes('monitor') || reason.includes('metric') || reason.includes('observab')) presentTypes.add('monitoring')
      if (reason.includes('payment') || reason.includes('billing') || reason.includes('stripe') || reason.includes('paypal')) presentTypes.add('payment')
    }
  }

  for (const required of survivalTypes) {
    if (!presentTypes.has(required)) {
      errors.push(`Missing survival allowlist type: ${required}`)
    }
  }

  return { valid: errors.length === 0, errors }
}