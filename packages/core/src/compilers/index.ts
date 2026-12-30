// wafi-react-core - Compiler Entry Point
// Orchestrates multi-target compilation: IR → RPZ, nftables, Cloudflare Worker, NGINX.
// The combined artifact hash becomes the rules_hash in the signed manifest.

import type { IRPolicy } from '../ir'
import { compileRPZ, type RPZCompileResult, type RPZCompileOptions } from './rpz'
import { compileNftables, type NftablesCompileResult, type NftablesCompileOptions } from './nftables'
import { compileCloudflareWorker, type CloudflareCompileResult, type CloudflareCompileOptions } from './cloudflare'
import { compileNginx, type NginxCompileResult, type NginxCompileOptions } from './nginx'
import { hashIR } from '../ir'

export interface CompileTargets {
  rpz?: RPZCompileOptions
  nftables?: NftablesCompileOptions
  cloudflare?: CloudflareCompileOptions
  nginx?: NginxCompileOptions
}

export interface CompiledArtifacts {
  ir: IRPolicy
  irHash: string
  rpz?: RPZCompileResult
  nftables?: NftablesCompileResult
  cloudflare?: CloudflareCompileResult
  nginx?: NginxCompileResult
  combinedHash: string // Hash of all artifact hashes - THIS becomes rules_hash in manifest
  compiledAt: string
}

export interface CompileOptions {
  targets: CompileTargets
  fixedTimestamp?: string // For deterministic compilation in tests
}

/**
 * Main compilation entry point.
 * Input: IRPolicy (canonical, sorted, normalized)
 * Output: CompiledArtifacts with combined hash for manifest
 */
export async function compilePolicy(
  policy: IRPolicy,
  options: CompileOptions
): Promise<CompiledArtifacts> {
  const compiledAt = options.fixedTimestamp ?? new Date().toISOString()

  // Compile all requested targets in parallel
  const results = await Promise.all([
    options.targets.rpz ? compileRPZ(policy, options.targets.rpz) : Promise.resolve(null),
    options.targets.nftables ? compileNftables(policy, options.targets.nftables) : Promise.resolve(null),
    options.targets.cloudflare ? compileCloudflareWorker(policy, options.targets.cloudflare) : Promise.resolve(null),
    options.targets.nginx ? compileNginx(policy, options.targets.nginx) : Promise.resolve(null)
  ])

  const [rpz, nftables, cloudflare, nginx] = results

  // Build artifact hashes map (sorted keys for determinism)
  const artifactHashes: Record<string, string> = {}
  if (rpz) artifactHashes.rpz = rpz.hash
  if (nftables) artifactHashes.nftables = nftables.hash
  if (cloudflare) artifactHashes.cloudflare = cloudflare.hash
  if (nginx) artifactHashes.nginx = nginx.hash

  // Combined hash = SHA-256 of canonical JSON of all artifact hashes
  // This is the rules_hash stored in the signed manifest
  const combinedHash = await computeCombinedHash(artifactHashes)

  return {
    ir: policy,
    irHash: await hashIR(policy),
    rpz: rpz ?? undefined,
    nftables: nftables ?? undefined,
    cloudflare: cloudflare ?? undefined,
    nginx: nginx ?? undefined,
    combinedHash,
    compiledAt
  }
}

async function computeCombinedHash(artifactHashes: Record<string, string>): Promise<string> {
  // Canonical JSON with sorted keys
  const canonical = JSON.stringify(artifactHashes, Object.keys(artifactHashes).sort())
  const encoder = new TextEncoder()
  const data = encoder.encode(canonical)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return 'sha256:' + hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Verify that compiled artifacts match expected hashes.
 * Used by edge agent on startup to validate artifact integrity.
 */
export async function verifyArtifacts(
  artifacts: CompiledArtifacts,
  expectedCombinedHash: string
): Promise<{ valid: boolean; mismatches: string[] }> {
  const mismatches: string[] = []

  // Recompute combined hash
  const artifactHashes: Record<string, string> = {}
  if (artifacts.rpz) artifactHashes.rpz = artifacts.rpz.hash
  if (artifacts.nftables) artifactHashes.nftables = artifacts.nftables.hash
  if (artifacts.cloudflare) artifactHashes.cloudflare = artifacts.cloudflare.hash
  if (artifacts.nginx) artifactHashes.nginx = artifacts.nginx.hash

  const recomputed = await computeCombinedHash(artifactHashes)

  if (recomputed !== expectedCombinedHash) {
    mismatches.push(`combinedHash: expected ${expectedCombinedHash}, got ${recomputed}`)
  }

  // Verify individual artifact hashes match their content
  if (artifacts.rpz) {
    const verified = await verifyArtifactHash(artifacts.rpz.zoneFile, artifacts.rpz.hash)
    if (!verified) mismatches.push('rpz: content hash mismatch')
  }
  if (artifacts.nftables) {
    const verified = await verifyArtifactHash(artifacts.nftables.ruleset, artifacts.nftables.hash)
    if (!verified) mismatches.push('nftables: content hash mismatch')
  }
  if (artifacts.cloudflare) {
    const verified = await verifyArtifactHash(artifacts.cloudflare.workerScript, artifacts.cloudflare.hash)
    if (!verified) mismatches.push('cloudflare: content hash mismatch')
  }
  if (artifacts.nginx) {
    const verified = await verifyArtifactHash(artifacts.nginx.config, artifacts.nginx.hash)
    if (!verified) mismatches.push('nginx: content hash mismatch')
  }

  return { valid: mismatches.length === 0, mismatches }
}

async function verifyArtifactHash(content: string, expectedHash: string): Promise<boolean> {
  const encoder = new TextEncoder()
  const data = encoder.encode(content)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  const actualHash = 'sha256:' + hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
  return actualHash === expectedHash
}

/**
 * Get compilation summary for API response / console display
 */
export function getCompilationSummary(artifacts: CompiledArtifacts) {
  return {
    irHash: artifacts.irHash,
    combinedHash: artifacts.combinedHash,
    compiledAt: artifacts.compiledAt,
    targets: {
      rpz: artifacts.rpz ? { records: artifacts.rpz.recordCount, hash: artifacts.rpz.hash } : null,
      nftables: artifacts.nftables ? { rules: artifacts.nftables.ruleCount, hash: artifacts.nftables.hash } : null,
      cloudflare: artifacts.cloudflare ? { workerSize: artifacts.cloudflare.workerScript.length, hash: artifacts.cloudflare.hash } : null,
      nginx: artifacts.nginx ? { configSize: artifacts.nginx.config.length, hash: artifacts.nginx.hash } : null
    }
  }
}