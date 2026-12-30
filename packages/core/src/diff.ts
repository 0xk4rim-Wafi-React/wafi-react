// wafi-react-core - Diff logic for policies
// Pure functions. Detects added/removed/modified rules, shared domains, CDN domains.

import type { Rule, DiffResult, CreateRuleInput } from './types'
import { RuleAction } from './types'
import { createHash } from 'crypto'

// ============================================================================
// Hash utilities
// ============================================================================

export function hashRules(rules: readonly Rule[]): string {
  const sorted = [...rules].sort((a, b) => a.id.localeCompare(b.id))
  const content = sorted.map(r => `${r.id}:${r.type}:${r.value}:${r.action}:${r.severity}`).join('|')
  return createHash('sha256').update(content).digest('hex')
}

export function hashScopes(scopes: readonly { id: string; name: string; type: string; targets: readonly string[] }[]): string {
  const sorted = [...scopes].sort((a, b) => a.id.localeCompare(b.id))
  const content = sorted.map(s => `${s.id}:${s.name}:${s.type}:${s.targets.join(',')}`).join('|')
  return createHash('sha256').update(content).digest('hex')
}

export function hashAllowlist(entries: readonly { id: string; type: string; value: string }[]): string {
  const sorted = [...entries].sort((a, b) => a.id.localeCompare(b.id))
  const content = sorted.map(e => `${e.id}:${e.type}:${e.value}`).join('|')
  return createHash('sha256').update(content).digest('hex')
}

// ============================================================================
// Domain extraction helpers
// ============================================================================

// Known CDN patterns (ASN / provider detection would be more robust in production)
const CDN_PATTERNS = [
  /\.cloudflare\.net$/i,
  /\.akamai\.net$/i,
  /\.fastly\.net$/i,
  /\.cloudfront\.net$/i,
  /\.azureedge\.net$/i,
  /\.googleapis\.com$/i,
  /\.gstatic\.com$/i,
  /\.cdn\./i,
  /^cdn\./i,
  /\.edgekey\.net$/i,
  /\.edgesuite\.net$/i
]

const SHARED_SERVICE_PATTERNS = [
  /^auth\./i,
  /^login\./i,
  /^sso\./i,
  /^api\./i,
  /^payment\./i,
  /^billing\./i,
  /^monitoring\./i,
  /^metrics\./i,
  /^ntp\./i
]

function extractDomain(value: string, type: string): string | null {
  // For RPZ rules, value is a domain
  // For CIDR, it's an IP range - no domain
  // For GeoIP, it's a country code - no domain
  if (type === 'rpz') {
    return value.replace(/^\*\./, '').toLowerCase()
  }
  return null
}

function isCdnDomain(domain: string): boolean {
  return CDN_PATTERNS.some(pattern => pattern.test(domain))
}

function isSharedServiceDomain(domain: string): boolean {
  return SHARED_SERVICE_PATTERNS.some(pattern => pattern.test(domain))
}

// ============================================================================
// Diff algorithm
// ============================================================================

export function diffRules(
  current: readonly Rule[],
  draft: readonly Rule[]
): DiffResult {
  const currentMap = new Map(current.map(r => [r.id, r]))
  const draftMap = new Map(draft.map(r => [r.id, r]))

  const added: Rule[] = []
  const removed: Rule[] = []
  const modified: { before: Rule; after: Rule }[] = []
  const sharedDomainsSet = new Set<string>()
  const cdnDomainsSet = new Set<string>()

  // Find added and modified
  for (const draftRule of draft) {
    const currentRule = currentMap.get(draftRule.id)
    if (!currentRule) {
      added.push(draftRule)
    } else if (!rulesEqual(currentRule, draftRule)) {
      modified.push({ before: currentRule, after: draftRule })
    }
  }

  // Find removed
  for (const currentRule of current) {
    if (!draftMap.has(currentRule.id)) {
      removed.push(currentRule)
    }
  }

  // Analyze domains for shared/CDN detection (only RPZ rules have domains)
  const allRules = [...current, ...draft]
  for (const rule of allRules) {
    if (rule.type === 'rpz') {
      const domain = extractDomain(rule.value, rule.type)
      if (domain) {
        if (isSharedServiceDomain(domain)) {
          sharedDomainsSet.add(domain)
        }
        if (isCdnDomain(domain)) {
          cdnDomainsSet.add(domain)
        }
      }
    }
  }

  return {
    added,
    removed,
    modified,
    sharedDomains: Array.from(sharedDomainsSet).sort(),
    cdnDomains: Array.from(cdnDomainsSet).sort()
  }
}

function rulesEqual(a: Rule, b: Rule): boolean {
  return (
    a.type === b.type &&
    a.value === b.value &&
    a.action === b.action &&
    a.severity === b.severity
  )
}

// ============================================================================
// Diff for input (pre-creation)
// ============================================================================

interface RuleInputDiffResult {
  readonly added: readonly CreateRuleInput[]
  readonly removed: readonly CreateRuleInput[]
  readonly modified: readonly { readonly before: CreateRuleInput; readonly after: CreateRuleInput }[]
}

export function diffRuleInputs(
  current: readonly CreateRuleInput[],
  draft: readonly CreateRuleInput[]
): RuleInputDiffResult {
  // Since inputs don't have IDs, we match by (type, value, action, severity)
  const currentKeyed = new Map(current.map(r => [`${r.type}:${r.value}:${r.action}:${r.severity}`, r]))
  const draftKeyed = new Map(draft.map(r => [`${r.type}:${r.value}:${r.action}:${r.severity}`, r]))

  const added: CreateRuleInput[] = []
  const removed: CreateRuleInput[] = []
  const modified: { before: CreateRuleInput; after: CreateRuleInput }[] = []

  for (const [key, draftRule] of draftKeyed) {
    const currentRule = currentKeyed.get(key)
    if (!currentRule) {
      added.push(draftRule)
    }
  }

  for (const [key, currentRule] of currentKeyed) {
    if (!draftKeyed.has(key)) {
      removed.push(currentRule)
    }
  }

  // No modified detection without stable IDs

  return { added, removed, modified }
}