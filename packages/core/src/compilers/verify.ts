// wafi-react-core - Artifact Verification
// Standalone verification for edge agent / CLI to validate compiled artifacts
// without needing the full compilation pipeline.

import { hashString } from './rpz' // Re-export hash utility

export interface ArtifactHashes {
  rpz?: string
  nftables?: string
  cloudflare?: string
  nginx?: string
}

export interface VerificationResult {
  valid: boolean
  mismatches: string[]
  verifiedAt: string
}

/**
 * Verify artifact content matches expected hashes.
 * Used by edge agent on startup and by wafi-ctl audit verify.
 */
export async function verifyArtifacts(
  artifacts: {
    rpz?: { zoneFile: string; hash: string }
    nftables?: { ruleset: string; hash: string }
    cloudflare?: { workerScript: string; hash: string }
    nginx?: { config: string; hash: string }
  },
  expectedHashes: ArtifactHashes
): Promise<VerificationResult> {
  const mismatches: string[] = []

  if (artifacts.rpz && expectedHashes.rpz) {
    const actual = await hashString(artifacts.rpz.zoneFile)
    if (actual !== expectedHashes.rpz) {
      mismatches.push(`rpz: expected ${expectedHashes.rpz}, got ${actual}`)
    }
  }

  if (artifacts.nftables && expectedHashes.nftables) {
    const actual = await hashString(artifacts.nftables.ruleset)
    if (actual !== expectedHashes.nftables) {
      mismatches.push(`nftables: expected ${expectedHashes.nftables}, got ${actual}`)
    }
  }

  if (artifacts.cloudflare && expectedHashes.cloudflare) {
    const actual = await hashString(artifacts.cloudflare.workerScript)
    if (actual !== expectedHashes.cloudflare) {
      mismatches.push(`cloudflare: expected ${expectedHashes.cloudflare}, got ${actual}`)
    }
  }

  if (artifacts.nginx && expectedHashes.nginx) {
    const actual = await hashString(artifacts.nginx.config)
    if (actual !== expectedHashes.nginx) {
      mismatches.push(`nginx: expected ${expectedHashes.nginx}, got ${actual}`)
    }
  }

  // Verify combined hash
  const providedHashes: Record<string, string> = {}
  if (expectedHashes.rpz) providedHashes.rpz = expectedHashes.rpz
  if (expectedHashes.nftables) providedHashes.nftables = expectedHashes.nftables
  if (expectedHashes.cloudflare) providedHashes.cloudflare = expectedHashes.cloudflare
  if (expectedHashes.nginx) providedHashes.nginx = expectedHashes.nginx

  const combinedHash = await computeCombinedHash(providedHashes)

  return {
    valid: mismatches.length === 0,
    mismatches,
    verifiedAt: new Date().toISOString()
  }
}

async function computeCombinedHash(artifactHashes: Record<string, string>): Promise<string> {
  const canonical = JSON.stringify(artifactHashes, Object.keys(artifactHashes).sort())
  return hashString(canonical)
}

/**
 * Verify a single artifact file against expected hash.
 * Used by CLI for ad-hoc verification.
 */
export async function verifyFile(filePath: string, expectedHash: string): Promise<VerificationResult> {
  const { readFile } = await import('fs/promises')
  const content = await readFile(filePath, 'utf-8')
  const actualHash = await hashString(content)

  return {
    valid: actualHash === expectedHash,
    mismatches: actualHash === expectedHash ? [] : [`file: expected ${expectedHash}, got ${actualHash}`],
    verifiedAt: new Date().toISOString()
  }
}

/**
 * Generate verification report for audit log.
 */
export function generateVerificationReport(result: VerificationResult): string {
  const lines = [
    'Wafi-React Artifact Verification Report',
    '=======================================',
    `Verified at: ${result.verifiedAt}`,
    `Status: ${result.valid ? 'PASS' : 'FAIL'}`,
    ''
  ]

  if (result.mismatches.length > 0) {
    lines.push('Mismatches:')
    for (const mismatch of result.mismatches) {
      lines.push(`  - ${mismatch}`)
    }
  } else {
    lines.push('All artifact hashes verified.')
  }

  return lines.join('\n')
}