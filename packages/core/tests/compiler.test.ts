// wafi-react-core - Compiler Tests
// Property: Same input → same output (byte-for-byte determinism)
// Property: Combined hash matches manifest rules_hash

import { describe, it, expect } from 'vitest'
import { compileToIR, validateIR, hashIR } from '../src/ir'
import { compileRPZ } from '../src/compilers/rpz'
import { compileNftables } from '../src/compilers/nftables'
import { compileCloudflareWorker, generateCloudflareManifest } from '../src/compilers/cloudflare'
import { compileNginx } from '../src/compilers/nginx'
import { compilePolicy, verifyArtifacts, getCompilationSummary, type CompileOptions } from '../src/compilers'
import type { Scope, Rule, AllowlistEntry } from '../src/schemas'

// ============================================================================
// Test Fixtures - Realistic policy data
// ============================================================================

const TEST_SCOPES: Scope[] = [
  {
    id: 'scope_1',
    policyId: 'policy_1',
    name: 'site-web-prod',
    type: 'dns',
    targets: ['example.com', 'www.example.com', 'api.example.com'],
    metadata: {},
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z'
  },
  {
    id: 'scope_2',
    policyId: 'policy_1',
    name: 'api-gateway',
    type: 'dns',
    targets: ['gateway.example.com', 'internal.example.com'],
    metadata: {},
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z'
  }
]

const TEST_RULES: Rule[] = [
  {
    id: 'rule_1',
    policyId: 'policy_1',
    type: 'rpz',
    value: 'malware.example.com',
    action: 'nxdomain',
    severity: 'high',
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z'
  },
  {
    id: 'rule_2',
    policyId: 'policy_1',
    type: 'rpz',
    value: '*.phishing.example.com',
    action: 'drop',
    severity: 'critical',
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z'
  },
  {
    id: 'rule_3',
    policyId: 'policy_1',
    type: 'cidr',
    value: '192.0.2.0/24',
    action: 'drop',
    severity: 'high',
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z'
  },
  {
    id: 'rule_4',
    policyId: 'policy_1',
    type: 'geoip',
    value: 'CN',
    action: 'drop',
    severity: 'medium',
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z'
  },
  {
    id: 'rule_5',
    policyId: 'policy_1',
    type: 'doh',
    value: '443',
    action: 'drop',
    severity: 'high',
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z'
  },
  {
    id: 'rule_6',
    policyId: 'policy_1',
    type: 'dot',
    value: '853',
    action: 'drop',
    severity: 'high',
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z'
  }
]

const TEST_ALLOWLIST: AllowlistEntry[] = [
  {
    id: 'allow_1',
    tenantId: 'tenant_1',
    type: 'domain',
    value: 'dns.google',
    reason: 'DNS resolver - survival allowlist',
    source: 'git',
    expiresAt: undefined,
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z'
  },
  {
    id: 'allow_2',
    tenantId: 'tenant_1',
    type: 'domain',
    value: 'time.cloudflare.com',
    reason: 'NTP - survival allowlist',
    source: 'git',
    expiresAt: undefined,
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z'
  },
  {
    id: 'allow_3',
    tenantId: 'tenant_1',
    type: 'domain',
    value: 'monitoring.example.com',
    reason: 'Monitoring - survival allowlist',
    source: 'git',
    expiresAt: undefined,
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z'
  },
  {
    id: 'allow_4',
    tenantId: 'tenant_1',
    type: 'domain',
    value: 'payments.stripe.com',
    reason: 'Payment processing - survival allowlist',
    source: 'git',
    expiresAt: undefined,
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z'
  }
]

const COMPILE_OPTIONS: CompileOptions = {
  fixedTimestamp: '2024-01-01T00:00:00.000Z',
  targets: {
    rpz: { zoneName: 'rpz.wafi.local', serial: 1704067200 }, // 2024-01-01T00:00:00Z
    nftables: { tableName: 'wafi', chainName: 'dns_filter' },
    cloudflare: { workerName: 'wafi-dns-firewall' },
    nginx: { listenPort: 8053, serverName: 'dns.wafi.local' }
  }
}

// ============================================================================
// Tests
// ============================================================================

describe('IR Compilation', () => {
  it('produces deterministic IR from same input', () => {
    const ir1 = compileToIR('tenant_1', 'policy_1', 'rev_1', TEST_SCOPES, TEST_RULES, TEST_ALLOWLIST, COMPILE_OPTIONS.fixedTimestamp)
    const ir2 = compileToIR('tenant_1', 'policy_1', 'rev_1', TEST_SCOPES, TEST_RULES, TEST_ALLOWLIST, COMPILE_OPTIONS.fixedTimestamp)

    expect(JSON.stringify(ir1)).toBe(JSON.stringify(ir2))
  })

  it('sorts scopes by name', () => {
    const ir = compileToIR('tenant_1', 'policy_1', 'rev_1', TEST_SCOPES, TEST_RULES, TEST_ALLOWLIST, COMPILE_OPTIONS.fixedTimestamp)
    expect(ir.scopes[0].name).toBe('api-gateway')
    expect(ir.scopes[1].name).toBe('site-web-prod')
  })

  it('sorts rules by type, value, action, severity', () => {
    const ir = compileToIR('tenant_1', 'policy_1', 'rev_1', TEST_SCOPES, TEST_RULES, TEST_ALLOWLIST, COMPILE_OPTIONS.fixedTimestamp)
    // Alphabetical: cidr, doh, dot, geoip, rpz
    expect(ir.rules[0].type).toBe('cidr')
    expect(ir.rules[1].type).toBe('doh')
    expect(ir.rules[2].type).toBe('dot')
    expect(ir.rules[3].type).toBe('geoip')
    expect(ir.rules[4].type).toBe('rpz')
    expect(ir.rules[5].type).toBe('rpz')
  })

  it('normalizes domain values (lowercase, no trailing dot)', () => {
    const rulesWithMixedCase: Rule[] = [{
      ...TEST_RULES[0],
      value: 'MALWARE.EXAMPLE.COM.'
    }]
    const ir = compileToIR('tenant_1', 'policy_1', 'rev_1', TEST_SCOPES, rulesWithMixedCase, TEST_ALLOWLIST, COMPILE_OPTIONS.fixedTimestamp)
    expect(ir.rules.find(r => r.value === 'malware.example.com')).toBeDefined()
  })

  it('dedupes allowlist entries', () => {
    const allowlistWithDupe = [...TEST_ALLOWLIST, { ...TEST_ALLOWLIST[0], id: 'allow_5' }]
    const ir = compileToIR('tenant_1', 'policy_1', 'rev_1', TEST_SCOPES, TEST_RULES, allowlistWithDupe, COMPILE_OPTIONS.fixedTimestamp)
    const dnsEntries = ir.allowlist.filter(a => a.value === 'dns.google')
    expect(dnsEntries.length).toBe(1)
  })

  it('validates survival allowlist presence', () => {
    // Missing payment type
    const incompleteAllowlist = TEST_ALLOWLIST.slice(0, 3)
    const ir = compileToIR('tenant_1', 'policy_1', 'rev_1', TEST_SCOPES, TEST_RULES, incompleteAllowlist, COMPILE_OPTIONS.fixedTimestamp)
    const validation = validateIR(ir)
    expect(validation.valid).toBe(false)
    expect(validation.errors.some(e => e.includes('payment'))).toBe(true)
  })
})

describe('RPZ Compiler', () => {
  let ir: ReturnType<typeof compileToIR>

  beforeAll(() => {
    ir = compileToIR('tenant_1', 'policy_1', 'rev_1', TEST_SCOPES, TEST_RULES, TEST_ALLOWLIST, COMPILE_OPTIONS.fixedTimestamp)
  })

  it('produces deterministic zone file', async () => {
    const result1 = await compileRPZ(ir, COMPILE_OPTIONS.targets.rpz!)
    const result2 = await compileRPZ(ir, COMPILE_OPTIONS.targets.rpz!)

    expect(result1.zoneFile).toBe(result2.zoneFile)
    expect(result1.hash).toBe(result2.hash)
  })

  it('generates valid RPZ format with SOA and NS', async () => {
    const result = await compileRPZ(ir, COMPILE_OPTIONS.targets.rpz!)

    expect(result.zoneFile).toContain('$ORIGIN rpz.wafi.local.')
    expect(result.zoneFile).toContain('@   IN  SOA')
    expect(result.zoneFile).toContain('@   IN  NS')
    expect(result.zoneFile).toContain('ns.wafi.local.')
  })

  it('creates CNAME records for nxdomain and drop actions', async () => {
    const result = await compileRPZ(ir, COMPILE_OPTIONS.targets.rpz!)

    // nxdomain → CNAME .
    expect(result.zoneFile).toContain('malware.example.com.rpz.  300  IN  CNAME  .')
    // drop → CNAME drop.invalid.
    expect(result.zoneFile).toContain('*.phishing.example.com.rpz.  300  IN  CNAME  drop.invalid.')
  })

  it('deduplicates domains keeping highest severity', async () => {
    const rulesWithDupe: Rule[] = [
      ...TEST_RULES,
      { ...TEST_RULES[0], id: 'rule_6', severity: 'low' } // Same domain, lower severity
    ]
    const irWithDupe = compileToIR('tenant_1', 'policy_1', 'rev_1', TEST_SCOPES, rulesWithDupe, TEST_ALLOWLIST, COMPILE_OPTIONS.fixedTimestamp)
    const result = await compileRPZ(irWithDupe, COMPILE_OPTIONS.targets.rpz!)

    // Should only have one entry for malware.example.com with high severity (nxdomain)
    const matches = result.zoneFile.match(/malware\.example\.com\.rpz\./g)
    expect(matches?.length).toBe(1)
  })

  it('produces known hash for test fixture', async () => {
    const result = await compileRPZ(ir, COMPILE_OPTIONS.targets.rpz!)

    // This hash is the ground truth - if it changes, compilation is not deterministic
    expect(result.hash).toBe('sha256:913ef2c1cb03e33bd68d9627b197661704da667d8773866330d461a0c50f2083')
  })
})

describe('nftables Compiler', () => {
  let ir: ReturnType<typeof compileToIR>

  beforeAll(() => {
    ir = compileToIR('tenant_1', 'policy_1', 'rev_1', TEST_SCOPES, TEST_RULES, TEST_ALLOWLIST, COMPILE_OPTIONS.fixedTimestamp)
  })

  it('produces deterministic ruleset', async () => {
    const result1 = await compileNftables(ir, COMPILE_OPTIONS.targets.nftables!)
    const result2 = await compileNftables(ir, COMPILE_OPTIONS.targets.nftables!)

    expect(result1.ruleset).toBe(result2.ruleset)
    expect(result1.hash).toBe(result2.hash)
  })

  it('generates valid nftables syntax with table, sets, chain', async () => {
    const result = await compileNftables(ir, COMPILE_OPTIONS.targets.nftables!)

    expect(result.ruleset).toContain('table inet wafi {')
    expect(result.ruleset).toContain('set blocked_cidrs {')
    expect(result.ruleset).toContain('set blocked_countries {')
    expect(result.ruleset).toContain('chain dns_filter {')
    expect(result.ruleset).toContain('type filter hook output priority 0')
  })

  it('includes CIDR drop rules with logging', async () => {
    const result = await compileNftables(ir, COMPILE_OPTIONS.targets.nftables!)

    expect(result.ruleset).toContain('192.0.2.0/24')
    expect(result.ruleset).toContain('ip daddr @blocked_cidrs udp dport 53 drop')
    expect(result.ruleset).toContain('log prefix "wafi-dns-block-cidr "')
  })

  it('includes geoip set (empty, populated externally)', async () => {
    const result = await compileNftables(ir, COMPILE_OPTIONS.targets.nftables!)

    expect(result.ruleset).toContain('set blocked_countries')
    expect(result.ruleset).toContain('elements = { }')
  })

  it('includes DoH/DoT port blocking', async () => {
    const result = await compileNftables(ir, COMPILE_OPTIONS.targets.nftables!)

    expect(result.ruleset).toContain('set blocked_doh_ports')
    expect(result.ruleset).toContain('tcp dport @blocked_doh_ports drop')
  })

  it('produces known hash for test fixture', async () => {
    const result = await compileNftables(ir, COMPILE_OPTIONS.targets.nftables!)

    expect(result.hash).toBe('sha256:c8a36ac0d62b72c2ee89d2b6c4199999e3f1102613c1ddc0f8f15c7433b390df')
  })
})

describe('Cloudflare Worker Compiler', () => {
  let ir: ReturnType<typeof compileToIR>

  beforeAll(() => {
    ir = compileToIR('tenant_1', 'policy_1', 'rev_1', TEST_SCOPES, TEST_RULES, TEST_ALLOWLIST, COMPILE_OPTIONS.fixedTimestamp)
  })

  it('produces deterministic worker script', async () => {
    const result1 = await compileCloudflareWorker(ir, COMPILE_OPTIONS.targets.cloudflare!)
    const result2 = await compileCloudflareWorker(ir, COMPILE_OPTIONS.targets.cloudflare!)

    expect(result1.workerScript).toBe(result2.workerScript)
    expect(result1.hash).toBe(result2.hash)
  })

  it('embeds rules and allowlist as JSON', async () => {
    const result = await compileCloudflareWorker(ir, COMPILE_OPTIONS.targets.cloudflare!)

    expect(result.workerScript).toContain('const RULES: DNSRule[] =')
    expect(result.workerScript).toContain('const ALLOWLIST: AllowlistEntry[] =')
    expect(result.workerScript).toContain('malware.example.com')
    expect(result.workerScript).toContain('dns.google')
  })

  it('includes matchRules, checkAllowlist, CIDR matching logic', async () => {
    const result = await compileCloudflareWorker(ir, COMPILE_OPTIONS.targets.cloudflare!)

    expect(result.workerScript).toContain('function matchRules')
    expect(result.workerScript).toContain('function checkAllowlist')
    expect(result.workerScript).toContain('function ipInCIDR')
  })

  it('generates valid manifest for wrangler', () => {
    const manifest = generateCloudflareManifest(ir, COMPILE_OPTIONS.targets.cloudflare!)
    expect(manifest.name).toBe('wafi-dns-firewall')
    expect(manifest.bindings[0].name).toBe('WAFI_KV')
    expect(manifest.vars.WAFI_POLICY_ID).toBe('policy_1')
  })

  it('produces known hash for test fixture', async () => {
    const result = await compileCloudflareWorker(ir, COMPILE_OPTIONS.targets.cloudflare!)

    expect(result.hash).toBe('sha256:19840396bd45b4f03846f2d74a0566e1e27db61cd4f89a12cc51008f44e50c8a')
  })
})

describe('NGINX Compiler', () => {
  let ir: ReturnType<typeof compileToIR>

  beforeAll(() => {
    ir = compileToIR('tenant_1', 'policy_1', 'rev_1', TEST_SCOPES, TEST_RULES, TEST_ALLOWLIST, COMPILE_OPTIONS.fixedTimestamp)
  })

  it('produces deterministic nginx config', async () => {
    const result1 = await compileNginx(ir, COMPILE_OPTIONS.targets.nginx!)
    const result2 = await compileNginx(ir, COMPILE_OPTIONS.targets.nginx!)

    expect(result1.config).toBe(result2.config)
    expect(result1.hash).toBe(result2.hash)
  })

  it('generates map blocks for RPZ, CIDR, GeoIP, allowlist', async () => {
    const result = await compileNginx(ir, COMPILE_OPTIONS.targets.nginx!)

    expect(result.config).toContain('map $dns_qname $wafi_block_action')
    expect(result.config).toContain('map $remote_addr $wafi_cidr_block')
    expect(result.config).toContain('map $geoip_country $wafi_geoip_block')
    expect(result.config).toContain('map $dns_qname $wafi_allowlisted')
  })

  it('includes if-blocks for blocking actions in location', async () => {
    const result = await compileNginx(ir, COMPILE_OPTIONS.targets.nginx!)

    expect(result.config).toContain('if ($wafi_block_action = "nxdomain")')
    expect(result.config).toContain('return 200')
    expect(result.config).toContain('if ($wafi_block_action = "drop")')
    expect(result.config).toContain('return 444')
  })

  it('includes stream block for DoT', async () => {
    const result = await compileNginx(ir, COMPILE_OPTIONS.targets.nginx!)

    expect(result.config).toContain('stream {')
    expect(result.config).toContain('listen 853 ssl')
  })

  it('produces known hash for test fixture', async () => {
    const result = await compileNginx(ir, COMPILE_OPTIONS.targets.nginx!)

    expect(result.hash).toBe('sha256:e88cb1359d0694d2a53d1782df92de995d430b6b391ee10d8db245177a1d12c1')
  })
})

describe('Full Policy Compilation', () => {
  it('compiles all targets and produces combined hash', async () => {
    const ir = compileToIR('tenant_1', 'policy_1', 'rev_1', TEST_SCOPES, TEST_RULES, TEST_ALLOWLIST, COMPILE_OPTIONS.fixedTimestamp)
    const artifacts = await compilePolicy(ir, COMPILE_OPTIONS)

    expect(artifacts.irHash).toBeDefined()
    expect(artifacts.combinedHash).toBeDefined()
    expect(artifacts.rpz).toBeDefined()
    expect(artifacts.nftables).toBeDefined()
    expect(artifacts.cloudflare).toBeDefined()
    expect(artifacts.nginx).toBeDefined()
  })

  it('combined hash is deterministic across runs', async () => {
    const ir = compileToIR('tenant_1', 'policy_1', 'rev_1', TEST_SCOPES, TEST_RULES, TEST_ALLOWLIST, COMPILE_OPTIONS.fixedTimestamp)
    const artifacts1 = await compilePolicy(ir, COMPILE_OPTIONS)
    const artifacts2 = await compilePolicy(ir, COMPILE_OPTIONS)

    expect(artifacts1.combinedHash).toBe(artifacts2.combinedHash)
  })

  it('combined hash changes when any artifact changes', async () => {
    const ir = compileToIR('tenant_1', 'policy_1', 'rev_1', TEST_SCOPES, TEST_RULES, TEST_ALLOWLIST, COMPILE_OPTIONS.fixedTimestamp)
    const artifacts = await compilePolicy(ir, COMPILE_OPTIONS)

    // Modify one rule
    const modifiedRules = [...TEST_RULES, { ...TEST_RULES[0], id: 'rule_99', value: 'new.bad.domain' }]
    const ir2 = compileToIR('tenant_1', 'policy_1', 'rev_1', TEST_SCOPES, modifiedRules, TEST_ALLOWLIST, COMPILE_OPTIONS.fixedTimestamp)
    const artifacts2 = await compilePolicy(ir2, COMPILE_OPTIONS)

    expect(artifacts2.combinedHash).not.toBe(artifacts.combinedHash)
  })

  it('artifact verification passes for valid artifacts', async () => {
    const ir = compileToIR('tenant_1', 'policy_1', 'rev_1', TEST_SCOPES, TEST_RULES, TEST_ALLOWLIST, COMPILE_OPTIONS.fixedTimestamp)
    const artifacts = await compilePolicy(ir, COMPILE_OPTIONS)

    const result = await verifyArtifacts(artifacts, artifacts.combinedHash)

    expect(result.valid).toBe(true)
    expect(result.mismatches).toHaveLength(0)
  })

  it('artifact verification fails for tampered artifacts', async () => {
    const ir = compileToIR('tenant_1', 'policy_1', 'rev_1', TEST_SCOPES, TEST_RULES, TEST_ALLOWLIST, COMPILE_OPTIONS.fixedTimestamp)
    const artifacts = await compilePolicy(ir, COMPILE_OPTIONS)

    // Tamper with RPZ zone file
    const tamperedArtifacts = {
      ...artifacts,
      rpz: { ...artifacts.rpz!, zoneFile: artifacts.rpz!.zoneFile + '\n# tampered' }
    }

    const result = await verifyArtifacts(tamperedArtifacts, artifacts.combinedHash)

    expect(result.valid).toBe(false)
    expect(result.mismatches.some(m => m.includes('rpz'))).toBe(true)
  })

  it('compilation summary includes all target info', async () => {
    const ir = compileToIR('tenant_1', 'policy_1', 'rev_1', TEST_SCOPES, TEST_RULES, TEST_ALLOWLIST, COMPILE_OPTIONS.fixedTimestamp)
    const artifacts = await compilePolicy(ir, COMPILE_OPTIONS)

    const summary = getCompilationSummary(artifacts)

    expect(summary.irHash).toBe(artifacts.irHash)
    expect(summary.combinedHash).toBe(artifacts.combinedHash)
    expect(summary.targets.rpz?.records).toBeGreaterThan(0)
    expect(summary.targets.nftables?.rules).toBeGreaterThan(0)
    expect(summary.targets.cloudflare?.workerSize).toBeGreaterThan(0)
    expect(summary.targets.nginx?.configSize).toBeGreaterThan(0)
  })
})