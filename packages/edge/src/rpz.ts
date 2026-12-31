// wafi-react-edge - RPZ sync
// Fetches manifest from API, generates RPZ zone file, notifies DNS server.

import { config } from './config'
import * as fs from 'fs'
import * as path from 'path'
import { jwtVerify } from 'jose'
import { createHash } from 'node:crypto'

type ManifestPayload = {
  revisionId: string
  tenantId: string
  scopes: string[]
  rulesHash: string
  issuedAt: string
  expiresAt: string
  nonce: string
  rules: Array<{
    type: string
    value: string
    action: 'nxdomain' | 'drop' | 'challenge' | 'lockdown'
  }>
}

interface RPZRecord {
  name: string
  type: 'CNAME' | 'A' | 'TXT'
  value: string
  ttl: number
  action: 'nxdomain' | 'drop'
}

interface RPZZone {
  name: string
  records: RPZRecord[]
}

let currentZones: RPZZone[] = []
let lastManifestHash = ''

export async function startRPZSync(): Promise<void> {
  console.log('🔄 Starting RPZ sync...')

  // Initial sync: a transient API failure must not kill the agent.
  try {
    await syncRPZ()
  } catch (error) {
    console.error('❌ Initial RPZ sync failed:', error)
  }

  // Periodic sync
  setInterval(async () => {
    try {
      await syncRPZ()
    } catch (error) {
      console.error('❌ RPZ sync error:', error)
    }
  }, config.RPZ_REFRESH_INTERVAL_MS)
}

async function syncRPZ(): Promise<void> {
  // Fetch manifest from API
  const response = await fetch(`${config.API_URL}/api/v1/manifest?domain=${encodeURIComponent(config.RPZ_ZONES)}`, {
    headers: { 'Accept': 'application/json', 'X-API-Key': config.API_KEY }
  })

  if (!response.ok) {
    if (response.status === 404) {
      console.log('📭 No manifest for this zone')
      return
    }
    throw new Error(`Manifest fetch failed: ${response.status}`)
  }

  const manifest = await response.json()

  // Verify JWS signature (in production, fetch from revision)
  // For now, skip verification in edge agent

  // Check if manifest changed
  const manifestHash = hashManifest(manifest)
  if (manifestHash === lastManifestHash) {
    console.log('📋 Manifest unchanged, skipping')
    return
  }

  // Generate zones
  const zones = generateRPZZones(manifest)

  // Write zone files
  await writeZoneFiles(zones)

  // Notify DNS server
  await notifyDNSServer()

  currentZones = zones
  lastManifestHash = manifestHash

  console.log(`✅ RPZ sync complete: ${zones.length} zones, ${zones.reduce((sum, z) => sum + z.records.length, 0)} records`)
}

export function hashManifest(manifest: ManifestPayload): string {
  return createHash('sha256').update(JSON.stringify(manifest.rules)).digest('hex')
}

export function generateRPZZones(manifest: ManifestPayload): RPZZone[] {
  const zones: Map<string, RPZRecord[]> = new Map()

  for (const rule of manifest.rules) {
    // NOTE: 'challenge' and 'lockdown' actions are not yet translated to RPZ.
    //       They currently result in no enforcement at the edge.
    if (rule.action === 'nxdomain' || rule.action === 'drop') {
      // Extract domain from rule value
      const domain = rule.value.replace(/^\*?\./, '') // Remove leading *.

      if (!zones.has(config.RPZ_ZONES)) {
        zones.set(config.RPZ_ZONES, [])
      }

      zones.get(config.RPZ_ZONES)!.push({
        name: domain,
        type: 'CNAME',
        value: rule.action === 'nxdomain' ? '.' : 'drop.invalid.',
        ttl: 300,
        action: rule.action
      })
    }
  }

  return Array.from(zones.entries()).map(([name, records]) => ({ name, records }))
}

async function writeZoneFiles(zones: RPZZone[]): Promise<void> {
  const zoneDir = config.RPZ_ZONE_DIR
  await fs.promises.mkdir(zoneDir, { recursive: true })

  for (const zone of zones) {
    let content = `$ORIGIN ${zone.name}\n`
    content += `$TTL 300\n`
    content += `@ IN SOA ns.wafi.local. hostmaster.wafi.local. (${Date.now()} 3600 1800 604800 300)\n`
    content += `@ IN NS ns.wafi.local.\n\n`

    for (const record of zone.records) {
      content += `${record.name} ${record.ttl} IN ${record.type} ${record.value}\n`
    }

    const filePath = path.join(zoneDir, `${zone.name}.zone`)
    await fs.promises.writeFile(filePath, content)
  }

  // Write named.conf include
  const includePath = path.join(zoneDir, 'wafi-rpz.conf')
  let includeContent = ''
  for (const zone of zones) {
    includeContent += `zone "${zone.name}" { type master; file "${path.join(zoneDir, `${zone.name}.zone`)}"; };\n`
  }
  await fs.promises.writeFile(includePath, includeContent)
}

async function notifyDNSServer(): Promise<void> {
  if (config.RPZ_NOTIFY_CMD) {
    try {
      const { exec } = await import('child_process')
      const { promisify } = await import('util')
      const execAsync = promisify(exec)
      await execAsync(config.RPZ_NOTIFY_CMD)
      console.log('📢 DNS server notified')
    } catch (error) {
      console.error('❌ DNS notify failed:', error)
    }
  }
}

export function getCurrentZones(): RPZZone[] {
  return currentZones
}