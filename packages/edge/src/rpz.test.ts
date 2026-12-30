import { describe, it, expect, beforeEach, vi } from 'vitest'
import { hashManifest, generateRPZZones, startRPZSync, getCurrentZones } from './rpz'
import * as fs from 'fs'

vi.mock('./config', () => ({
  config: {
    API_URL: 'http://localhost:3000',
    API_KEY: 'test-key',
    RPZ_ZONES: 'rpz.wafi.local',
    RPZ_REFRESH_INTERVAL_MS: 60000,
    RPZ_NOTIFY_CMD: undefined
  }
}))

vi.mock('fs', () => ({
  promises: {
    mkdir: vi.fn().mockResolvedValue(undefined),
    writeFile: vi.fn().mockResolvedValue(undefined)
  }
}))

vi.mock('child_process', () => ({
  exec: vi.fn()
}))

vi.mock('util', () => ({
  promisify: vi.fn(() => vi.fn().mockResolvedValue({ stdout: '', stderr: '' }))
}))

describe('rpz.ts', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const sampleManifest = {
    revisionId: 'rev-1',
    tenantId: 'tenant-1',
    scopes: ['default'],
    rulesHash: 'abc123',
    issuedAt: '2024-01-01T00:00:00Z',
    expiresAt: '2024-01-02T00:00:00Z',
    nonce: 'nonce-1',
    rules: [
      { type: 'domain', value: 'evil.com', action: 'nxdomain' as const },
      { type: 'domain', value: '*.malicious.net', action: 'drop' as const },
      { type: 'domain', value: 'bad.example.org', action: 'challenge' as const },
      { type: 'domain', value: 'lockdown.test', action: 'lockdown' as const }
    ]
  }

  describe('hashManifest', () => {
    it('produces deterministic SHA256 hash of rules array', () => {
      const hash1 = hashManifest(sampleManifest)
      const hash2 = hashManifest(sampleManifest)
      expect(hash1).toBe(hash2)
      expect(hash1).toHaveLength(64) // SHA256 hex = 64 chars
    })

    it('produces different hash when rules change', () => {
      const hash1 = hashManifest(sampleManifest)
      const modifiedManifest = { ...sampleManifest, rules: [...sampleManifest.rules, { type: 'domain', value: 'new.com', action: 'nxdomain' as const }] }
      const hash2 = hashManifest(modifiedManifest)
      expect(hash1).not.toBe(hash2)
    })
  })

  describe('generateRPZZones', () => {
    it('generates correct RPZ records for nxdomain and drop actions only', () => {
      const zones = generateRPZZones(sampleManifest)

      expect(zones).toHaveLength(1)
      expect(zones[0].name).toBe('rpz.wafi.local')
      expect(zones[0].records).toHaveLength(2)

      // nxdomain rule
      const nxdomainRecord = zones[0].records.find(r => r.action === 'nxdomain')
      expect(nxdomainRecord).toBeDefined()
      expect(nxdomainRecord!.name).toBe('evil.com')
      expect(nxdomainRecord!.type).toBe('CNAME')
      expect(nxdomainRecord!.value).toBe('.')
      expect(nxdomainRecord!.ttl).toBe(300)

      // drop rule
      const dropRecord = zones[0].records.find(r => r.action === 'drop')
      expect(dropRecord).toBeDefined()
      expect(dropRecord!.name).toBe('malicious.net') // leading *. stripped
      expect(dropRecord!.type).toBe('CNAME')
      expect(dropRecord!.value).toBe('drop.invalid.')
      expect(dropRecord!.ttl).toBe(300)
    })

    it('skips challenge and lockdown actions (not yet enforced at edge)', () => {
      const zones = generateRPZZones(sampleManifest)
      const challengeRecord = zones[0].records.find(r => r.action === 'challenge')
      const lockdownRecord = zones[0].records.find(r => r.action === 'lockdown')
      expect(challengeRecord).toBeUndefined()
      expect(lockdownRecord).toBeUndefined()
    })

    it('owner name is relative to zone apex (no .rpz. suffix)', () => {
      const zones = generateRPZZones(sampleManifest)
      for (const record of zones[0].records) {
        // Owner name should NOT end with .rpz. - it's relative to rpz.wafi.local apex
        expect(record.name).not.toMatch(/\.rpz\.$/)
        // Should be just the domain (e.g., 'evil.com', 'malicious.net')
        expect(record.name).not.toContain('.rpz.')
      }
    })

    it('strips leading *. from wildcard domains', () => {
      const wildcardManifest = {
        ...sampleManifest,
        rules: [
          { type: 'domain', value: '*.wildcard.example.com', action: 'nxdomain' as const }
        ]
      }
      const zones = generateRPZZones(wildcardManifest)
      const record = zones[0].records[0]
      expect(record.name).toBe('wildcard.example.com')
    })
  })

  describe('startRPZSync / syncRPZ', () => {
    it('exports startRPZSync and getCurrentZones', () => {
      expect(typeof startRPZSync).toBe('function')
      expect(typeof getCurrentZones).toBe('function')
    })
  })
})