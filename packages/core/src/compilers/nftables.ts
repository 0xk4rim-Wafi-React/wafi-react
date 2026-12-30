// wafi-react-core - nftables Ruleset Compiler
// Generates deterministic nftables rules for kernel-level DNS filtering.
// Same IR → same nftables config (byte-for-byte).

import type { IRPolicy, IRRule } from '../ir'

export interface NftablesCompileOptions {
  tableName?: string // default: "wafi"
  chainName?: string // default: "dns_filter"
  family?: 'inet' | 'ip' | 'ip6' // default: "inet"
  dnsPort?: number // default: 53
  dropAction?: 'drop' | 'reject' // default: "drop"
  logPrefix?: string // default: "wafi-dns-block"
  enableLogging?: boolean // default: true
}

export interface NftablesCompileResult {
  ruleset: string
  ruleCount: number
  hash: string // SHA-256 of ruleset
}

// CIDR matching for nftables (IP-based rules)
function cidrToNftables(cidr: string): string {
  // nftables expects ip saddr/daddr <cidr>
  return cidr
}

// Domain matching via nftables: requires userspace helper or DNS inspection
// For kernel-level, we match on IP (cidr rules) or use set with resolver IPs
// RPZ-style domain blocking is done in DNS server, not nftables
// nftables here handles: CIDR drop, geoip (via IP sets), DoH/DoT port blocking

export async function compileNftables(
  policy: IRPolicy,
  options: NftablesCompileOptions = {}
): Promise<NftablesCompileResult> {
  const opts: Required<NftablesCompileOptions> = {
    tableName: options.tableName ?? 'wafi',
    chainName: options.chainName ?? 'dns_filter',
    family: options.family ?? 'inet',
    dnsPort: options.dnsPort ?? 53,
    dropAction: options.dropAction ?? 'drop',
    logPrefix: options.logPrefix ?? 'wafi-dns-block',
    enableLogging: options.enableLogging ?? true
  }

  const lines: string[] = []

  // Table definition
  lines.push(`table ${opts.family} ${opts.tableName} {`)

  // Sets for CIDR rules
  const cidrRules = policy.rules.filter(r => r.type === 'cidr' && r.action === 'drop')
  if (cidrRules.length > 0) {
    lines.push(`  set blocked_cidrs {`)
    lines.push(`    type ipv4_addr`)
    lines.push(`    flags interval`)
    lines.push(`    elements = {`)
    const cidrs = [...new Set(cidrRules.map(r => cidrToNftables(r.value)))].sort()
    for (const cidr of cidrs) {
      lines.push(`      ${cidr}`)
    }
    lines.push(`    }`)
    lines.push(`  }`)
    lines.push('')
  }

  // Sets for GeoIP (country codes → IP ranges populated externally)
  const geoipRules = policy.rules.filter(r => r.type === 'geoip' && r.action === 'drop')
  if (geoipRules.length > 0) {
    lines.push(`  set blocked_countries {`)
    lines.push(`    type ipv4_addr`)
    lines.push(`    flags interval`)
    lines.push(`    elements = { }`) // Populated by external controller
    lines.push(`  }`)
    lines.push('')
  }

  // DoH/DoT port blocking sets
  const dohRules = policy.rules.filter(r => r.type === 'doh' && r.action === 'drop')
  const dotRules = policy.rules.filter(r => r.type === 'dot' && r.action === 'drop')
  if (dohRules.length > 0 || dotRules.length > 0) {
    lines.push(`  set blocked_doh_ports {`)
    lines.push(`    type inet_service`)
    lines.push(`    elements = { 443, 853 }`) // Standard DoH/DoT ports
    lines.push(`  }`)
    lines.push('')
  }

  // Main chain
  lines.push(`  chain ${opts.chainName} {`)
  lines.push(`    type filter hook output priority 0; policy accept;`)
  lines.push('')

  // Rule 1: Drop blocked CIDRs (DNS traffic to malicious IPs)
  if (cidrRules.length > 0) {
    lines.push(`    # Block DNS to malicious CIDRs`)
    lines.push(`    ip daddr @blocked_cidrs udp dport ${opts.dnsPort} ${opts.dropAction}`)
    if (opts.enableLogging) {
      lines.push(`      log prefix "${opts.logPrefix}-cidr "`)
    }
    lines.push('')
  }

  // Rule 2: Drop blocked countries (geoip)
  if (geoipRules.length > 0) {
    lines.push(`    # Block DNS to geo-blocked countries`)
    lines.push(`    ip daddr @blocked_countries udp dport ${opts.dnsPort} ${opts.dropAction}`)
    if (opts.enableLogging) {
      lines.push(`      log prefix "${opts.logPrefix}-geoip "`)
    }
    lines.push('')
  }

  // Rule 3: Block DoH/DoT ports
  if (dohRules.length > 0 || dotRules.length > 0) {
    lines.push(`    # Block DoH/DoT`)
    lines.push(`    tcp dport @blocked_doh_ports ${opts.dropAction}`)
    if (opts.enableLogging) {
      lines.push(`      log prefix "${opts.logPrefix}-doh "`)
    }
    lines.push('')
  }

  // Allowlist: DNS to critical infrastructure (bypass blocking)
  const allowlistDomains = policy.allowlist.filter(a => a.type === 'domain' || a.type === 'exact')
  // Note: Domain allowlist requires resolver integration (RPZ) or IP sets
  // For nftables, we'd need an "allowed_cidrs" set populated by resolver
  if (allowlistDomains.length > 0) {
    lines.push(`    # Allowlist bypass (requires external IP set population)`)
    lines.push(`    ip daddr @allowed_cidrs udp dport ${opts.dnsPort} accept`)
    lines.push('')
  }

  lines.push(`  }`)
  lines.push(`}`)

  const ruleset = lines.join('\n') + '\n'
  const hash = await hashString(ruleset)

  // Count actual filtering rules (not set definitions)
  const ruleCount = cidrRules.length + geoipRules.length + (dohRules.length > 0 || dotRules.length > 0 ? 1 : 0)

  return { ruleset, ruleCount, hash }
}

async function hashString(str: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(str)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return 'sha256:' + hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}

// ============================================================================
// Apply helper (for edge agent)
// ============================================================================

export interface NftablesApplyResult {
  success: boolean
  output: string
  error?: string
}

// In the edge agent (Go), this would shell out to `nft -f` or use libnftables
// Here we provide the interface for the edge agent to implement
export async function applyNftables(ruleset: string): Promise<NftablesApplyResult> {
  // Placeholder - actual implementation in Go edge agent
  // Uses `nft -f /dev/stdin <<< "$ruleset"` for atomic apply
  return { success: true, output: 'Applied (stub)' }
}

// Idempotent apply: compare current ruleset hash with desired hash
export async function getCurrentNftablesHash(tableName: string = 'wafi'): Promise<string | null> {
  // Placeholder - actual: `nft list table inet wafi | sha256sum`
  return null
}