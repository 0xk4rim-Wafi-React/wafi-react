// wafi-react-core - RPZ Zone Compiler
// Generates deterministic RPZ zone files loadable by Unbound/PowerDNS/BIND.
// Same IR → same zone file (byte-for-byte).

import type { IRPolicy, IRRule } from '../ir'

export interface RPZCompileOptions {
  zoneName?: string // e.g., "rpz.wafi.local"
  ttl?: number // default 300
  serial?: number // default: timestamp-based for determinism
  nameserver?: string // default: "ns.wafi.local"
  hostmaster?: string // default: "hostmaster.wafi.local"
  nxdomainTarget?: string // default: "." (root)
  dropTarget?: string // default: "drop.invalid."
}

export interface RPZCompileResult {
  zoneFile: string
  recordCount: number
  hash: string // SHA-256 of zone file
}

// RPZ Action mapping
const RPZ_ACTION_MAP: Record<string, { type: 'CNAME'; value: string }> = {
  nxdomain: { type: 'CNAME', value: '.' },        // NXDOMAIN via root CNAME
  drop: { type: 'CNAME', value: 'drop.invalid.' } // DROP via non-resolving CNAME
  // challenge/lockdown not applicable in RPZ - handled by edge mode
}

export async function compileRPZ(
  policy: IRPolicy,
  options: RPZCompileOptions
): Promise<RPZCompileResult> {
  const opts: Required<RPZCompileOptions> = {
    zoneName: options.zoneName ?? 'rpz.wafi.local',
    ttl: options.ttl ?? 300,
    serial: options.serial ?? Math.floor(Date.now() / 1000), // Deterministic if fixed timestamp
    nameserver: options.nameserver ?? 'ns.wafi.local',
    hostmaster: options.hostmaster ?? 'hostmaster.wafi.local',
    nxdomainTarget: options.nxdomainTarget ?? '.',
    dropTarget: options.dropTarget ?? 'drop.invalid.'
  }

  // Collect unique domain rules (nxdomain/drop only)
  const domainRules = new Map<string, IRRule>()

  for (const rule of policy.rules) {
    if (rule.type === 'rpz' && (rule.action === 'nxdomain' || rule.action === 'drop')) {
      const domain = normalizeDomainForRPZ(rule.value)
      // Deduplicate: keep highest severity
      const existing = domainRules.get(domain)
      if (!existing || severityOrder(rule.severity) > severityOrder(existing.severity)) {
        domainRules.set(domain, rule)
      }
    }
  }

  // Sort domains for deterministic output
  const sortedDomains = Array.from(domainRules.entries()).sort(([a], [b]) => a.localeCompare(b))

  // Build zone file
  const lines: string[] = []

  // Header
  lines.push(`$ORIGIN ${opts.zoneName}.`)
  lines.push(`$TTL ${opts.ttl}`)
  lines.push('')
  lines.push(`@   IN  SOA  ${opts.nameserver}. ${opts.hostmaster}. (`)
  lines.push(`        ${opts.serial}  ; serial`)
  lines.push(`        3600       ; refresh (1 hour)`)
  lines.push(`        1800       ; retry (30 min)`)
  lines.push(`        604800     ; expire (1 week)`)
  lines.push(`        300        ; minimum (5 min)`)
  lines.push(`        )`)
  lines.push(`@   IN  NS   ${opts.nameserver}.`)
  lines.push('')

  // RPZ records
  for (const [domain, rule] of sortedDomains) {
    const action = RPZ_ACTION_MAP[rule.action]
    if (!action) continue

    // RPZ format: <domain>.rpz. IN CNAME <action>
    // For exact match: domain.rpz.
    // For subdomain match: *.domain.rpz.
    const isWildcard = rule.value.startsWith('*.')
    const rpzName = isWildcard ? `*.${domain}` : domain
    lines.push(`${rpzName}.rpz.  ${opts.ttl}  IN  ${action.type}  ${action.value}`)
  }

  lines.push('') // Final newline

  const zoneFile = lines.join('\n')
  const hash = await hashString(zoneFile)

  return {
    zoneFile,
    recordCount: sortedDomains.length,
    hash
  }
}

function normalizeDomainForRPZ(value: string): string {
  // Remove leading *. for wildcard, lowercase, remove trailing dot
  return value.replace(/^\*\./, '').toLowerCase().replace(/\.$/, '')
}

function severityOrder(severity: string): number {
  const order: Record<string, number> = { low: 1, medium: 2, high: 3, critical: 4 }
  return order[severity] ?? 0
}

export async function hashString(str: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(str)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return 'sha256:' + hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}

// ============================================================================
// Multi-zone support (for multiple scope types)
// ============================================================================

export interface MultiZoneRPZResult {
  zones: Map<string, RPZCompileResult>
  combinedHash: string
}

export async function compileMultiZoneRPZ(
  policy: IRPolicy,
  baseOptions: RPZCompileOptions
): Promise<MultiZoneRPZResult> {
  const zones = new Map<string, RPZCompileResult>()

  // Group rules by scope type for zone separation
  // For now, single zone per policy (can be extended)
  const result = await compileRPZ(policy, baseOptions)
  zones.set(baseOptions.zoneName ?? 'rpz.wafi.local', result)

  // Combined hash = hash of concatenated sorted zone hashes
  const zoneHashes = Array.from(zones.values())
    .map(z => z.hash)
    .sort()
    .join('')

  const combinedHash = await hashString(zoneHashes)

  return { zones, combinedHash }
}