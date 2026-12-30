// wafi-react-core - Diff tests
// Added/removed/modified, shared domains, CDN domains detection.

import { describe, it, expect } from 'vitest'
import { diffRules, diffRuleInputs, hashRules, hashScopes, hashAllowlist } from '../src/diff'
import type { Rule, CreateRuleInput } from '../src/types'
import { RuleAction, RuleType } from '../src/types'

describe('Hash functions', () => {
  it('hashRules produces consistent output', () => {
    const rules: Rule[] = [
      { id: 'rule_1', policyId: 'pol_1', type: 'rpz', value: 'a.com', action: 'nxdomain', severity: 'high', createdAt: '2024-01-01T00:00:00Z', updatedAt: '2024-01-01T00:00:00Z' },
      { id: 'rule_2', policyId: 'pol_1', type: 'cidr', value: '10.0.0.0/8', action: 'drop', severity: 'medium', createdAt: '2024-01-01T00:00:00Z', updatedAt: '2024-01-01T00:00:00Z' }
    ]
    const h1 = hashRules(rules)
    const h2 = hashRules([...rules].reverse())
    expect(h1).toBe(h2)
    expect(h1).toHaveLength(64)
  })

  it('hashScopes produces consistent output', () => {
    const scopes = [
      { id: 'scope_1', name: 'site-web-prod', type: 'dns', targets: ['example.com'] },
      { id: 'scope_2', name: 'api-gateway', type: 'ip', targets: ['10.0.0.0/8'] }
    ]
    const h1 = hashScopes(scopes)
    const h2 = hashScopes([...scopes].reverse())
    expect(h1).toBe(h2)
    expect(h1).toHaveLength(64)
  })

  it('hashAllowlist produces consistent output', () => {
    const entries = [
      { id: 'al_1', type: 'domain', value: 'auth.example.com' },
      { id: 'al_2', type: 'domain', value: 'ntp.example.com' }
    ]
    const h1 = hashAllowlist(entries)
    const h2 = hashAllowlist([...entries].reverse())
    expect(h1).toBe(h2)
    expect(h1).toHaveLength(64)
  })
})

describe('diffRules', () => {
  const createRule = (overrides: Partial<Rule> = {}): Rule => ({
    id: 'rule_1',
    policyId: 'pol_1',
    type: 'rpz',
    value: 'malicious.com',
    action: 'nxdomain',
    severity: 'high',
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
    ...overrides
  })

  it('detects added rules', () => {
    const current: Rule[] = [createRule({ id: 'rule_1' })]
    const draft: Rule[] = [
      createRule({ id: 'rule_1' }),
      createRule({ id: 'rule_2', value: 'newbad.com' })
    ]
    const result = diffRules(current, draft)
    expect(result.added).toHaveLength(1)
    expect(result.added[0].id).toBe('rule_2')
    expect(result.removed).toHaveLength(0)
    expect(result.modified).toHaveLength(0)
  })

  it('detects removed rules', () => {
    const current: Rule[] = [
      createRule({ id: 'rule_1' }),
      createRule({ id: 'rule_2', value: 'oldbad.com' })
    ]
    const draft: Rule[] = [createRule({ id: 'rule_1' })]
    const result = diffRules(current, draft)
    expect(result.added).toHaveLength(0)
    expect(result.removed).toHaveLength(1)
    expect(result.removed[0].id).toBe('rule_2')
  })

  it('detects modified rules', () => {
    const current: Rule[] = [createRule({ id: 'rule_1', action: 'nxdomain', severity: 'high' })]
    const draft: Rule[] = [createRule({ id: 'rule_1', action: 'drop', severity: 'critical' })]
    const result = diffRules(current, draft)
    expect(result.added).toHaveLength(0)
    expect(result.removed).toHaveLength(0)
    expect(result.modified).toHaveLength(1)
    expect(result.modified[0].before.action).toBe('nxdomain')
    expect(result.modified[0].after.action).toBe('drop')
  })

  it('detects shared service domains', () => {
    const current: Rule[] = [
      createRule({ id: 'rule_1', value: 'auth.example.com' }),
      createRule({ id: 'rule_2', value: 'login.example.com' })
    ]
    const draft: Rule[] = [
      createRule({ id: 'rule_3', value: 'sso.example.com' })
    ]
    const result = diffRules(current, draft)
    expect(result.sharedDomains).toContain('auth.example.com')
    expect(result.sharedDomains).toContain('login.example.com')
    expect(result.sharedDomains).toContain('sso.example.com')
  })

  it('detects CDN domains', () => {
    const current: Rule[] = [
      createRule({ id: 'rule_1', value: 'cdn.example.com' }),
      createRule({ id: 'rule_2', value: 'assets.cloudflare.net' })
    ]
    const draft: Rule[] = [
      createRule({ id: 'rule_3', value: 'static.akamai.net' })
    ]
    const result = diffRules(current, draft)
    expect(result.cdnDomains).toContain('cdn.example.com')
    expect(result.cdnDomains).toContain('assets.cloudflare.net')
    expect(result.cdnDomains).toContain('static.akamai.net')
  })

  it('does not detect domains for non-RPZ rules', () => {
    const current: Rule[] = [
      createRule({ id: 'rule_1', type: 'cidr', value: '192.168.1.0/24' }),
      createRule({ id: 'rule_2', type: 'geoip', value: 'CN' })
    ]
    const draft: Rule[] = [
      createRule({ id: 'rule_3', type: 'cidr', value: '10.0.0.0/8' })
    ]
    const result = diffRules(current, draft)
    expect(result.sharedDomains).toHaveLength(0)
    expect(result.cdnDomains).toHaveLength(0)
  })

  it('handles empty arrays', () => {
    const result = diffRules([], [])
    expect(result.added).toHaveLength(0)
    expect(result.removed).toHaveLength(0)
    expect(result.modified).toHaveLength(0)
    expect(result.sharedDomains).toHaveLength(0)
    expect(result.cdnDomains).toHaveLength(0)
  })
})

describe('diffRuleInputs', () => {
  const createInput = (overrides: Partial<CreateRuleInput> = {}): CreateRuleInput => ({
    type: 'rpz',
    value: 'malicious.com',
    action: 'nxdomain',
    severity: 'high',
    ...overrides
  })

  it('detects added inputs', () => {
    const current: CreateRuleInput[] = [createInput({ value: 'a.com' })]
    const draft: CreateRuleInput[] = [createInput({ value: 'a.com' }), createInput({ value: 'b.com' })]
    const result = diffRuleInputs(current, draft)
    expect(result.added).toHaveLength(1)
    expect(result.added[0].value).toBe('b.com')
  })

  it('detects removed inputs', () => {
    const current: CreateRuleInput[] = [createInput({ value: 'a.com' }), createInput({ value: 'b.com' })]
    const draft: CreateRuleInput[] = [createInput({ value: 'a.com' })]
    const result = diffRuleInputs(current, draft)
    expect(result.removed).toHaveLength(1)
    expect(result.removed[0].value).toBe('b.com')
  })

  it('no modified detection without IDs', () => {
    const current: CreateRuleInput[] = [createInput({ value: 'a.com', severity: 'high' })]
    const draft: CreateRuleInput[] = [createInput({ value: 'a.com', severity: 'critical' })]
    const result = diffRuleInputs(current, draft)
    // Different severity = different key = removed + added
    expect(result.removed).toHaveLength(1)
    expect(result.added).toHaveLength(1)
    expect(result.modified).toHaveLength(0)
  })
})