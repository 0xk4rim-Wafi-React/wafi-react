// wafi-react-edge - Allowlist sync
// Pulls survival allowlist from API, caches locally for fast path evaluation.

import { config } from './config'

interface AllowlistEntry {
  id: string
  type: 'domain' | 'cidr' | 'exact'
  value: string
  reason: string
  expiresAt?: string
}

let allowlistCache: AllowlistEntry[] = []
let lastSync = 0

export async function startAllowlistSync(): Promise<void> {
  console.log('📋 Starting allowlist sync...')

  // Initial sync: a transient API failure must not kill the agent.
  try {
    await syncAllowlist()
  } catch (error) {
    console.error('❌ Initial allowlist sync failed:', error)
  }

  // Periodic sync
  setInterval(async () => {
    try {
      await syncAllowlist()
    } catch (error) {
      console.error('❌ Allowlist sync error:', error)
    }
  }, config.ALLOWLIST_SYNC_INTERVAL_MS)
}

async function syncAllowlist(): Promise<void> {
  try {
    const response = await fetch(`${config.API_URL}/api/v1/allowlist`, {
      headers: { 'Authorization': `Bearer ${config.API_KEY}` }
    })

    if (!response.ok) {
      throw new Error(`Allowlist fetch failed: ${response.status}`)
    }

    const entries = await response.json()

    // Filter expired
    const now = new Date()
    const validEntries = entries.filter((e: AllowlistEntry) =>
      !e.expiresAt || new Date(e.expiresAt) > now
    )

    allowlistCache = validEntries
    lastSync = Date.now()

    console.log(`✅ Allowlist synced: ${validEntries.length} entries (${entries.length - validEntries.length} expired filtered)`)
  } catch (error) {
    console.error('❌ Allowlist sync failed:', error)
    throw error
  }
}

export function checkAllowlist(domain: string): AllowlistEntry | null {
  const normalized = domain.toLowerCase().replace(/^\./, '')

  for (const entry of allowlistCache) {
    if (isMatch(normalized, entry)) {
      return entry
    }
  }
  return null
}

function isMatch(domain: string, entry: AllowlistEntry): boolean {
  switch (entry.type) {
    case 'exact':
      return domain === entry.value.toLowerCase()

    case 'domain':
      const entryDomain = entry.value.toLowerCase().replace(/^\./, '')
      return domain === entryDomain || domain.endsWith('.' + entryDomain)

    case 'cidr':
      // For domains, CIDR doesn't apply directly
      // Could be used for IP-based allowlist in RPZ
      return false

    default:
      return false
  }
}

export function getAllowlistCache(): readonly AllowlistEntry[] {
  return allowlistCache
}

export function getLastSync(): number {
  return lastSync
}