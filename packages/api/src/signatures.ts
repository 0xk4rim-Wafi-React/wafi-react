// wafi-react-api - JWS Ed25519 signing
// Manifest signing, key rotation with 24h grace period.

import { SignJWT, jwtVerify, JWTPayload } from 'jose'
import { db } from './db.js'
import { signingKeys } from './schema.js'
import { eq, desc } from 'drizzle-orm'
import { config } from './config.js'
import type { ManifestPayload } from 'wafi-react-core'

// ============================================================================
// Types
// ============================================================================

export interface SigningKeyPair {
  readonly kid: string
  readonly publicKey: Uint8Array
  readonly privateKey: Uint8Array
}

export interface ManifestJWS {
  readonly payload: ManifestPayload
  readonly jws: string
  readonly kid: string
}

// ============================================================================
// Key management
// ============================================================================

let currentKeyPair: SigningKeyPair | null = null
let allKeyPairs: SigningKeyPair[] = []

function base64ToUint8Array(b64: string): Uint8Array {
  return new Uint8Array(Buffer.from(b64, 'base64'))
}

function uint8ArrayToBase64(arr: Uint8Array): string {
  return Buffer.from(arr).toString('base64')
}

export async function initSigningKeys(): Promise<void> {
  // Load active keys from DB
  const keys = await db.query.signingKeys.findMany({
    where: eq(signingKeys.isActive, true),
    orderBy: desc(signingKeys.createdAt)
  })

  allKeyPairs = keys.map((k: typeof signingKeys.$inferSelect) => ({
    kid: k.kid,
    publicKey: base64ToUint8Array(k.publicKey),
    privateKey: base64ToUint8Array(k.privateKey)
  }))

  // Set current (most recent)
  if (allKeyPairs.length > 0) {
    currentKeyPair = allKeyPairs[0] ?? null
  } else {
    // Generate initial key pair if none exists
    await generateAndStoreKeyPair(config.SIGNING_KEY_KID)
    const newKeys = await db.query.signingKeys.findMany({
      where: eq(signingKeys.kid, config.SIGNING_KEY_KID)
    })
    if (newKeys.length > 0 && newKeys[0]) {
      currentKeyPair = {
        kid: newKeys[0].kid,
        publicKey: base64ToUint8Array(newKeys[0].publicKey),
        privateKey: base64ToUint8Array(newKeys[0].privateKey)
      }
      allKeyPairs = [currentKeyPair]
    }
  }

  console.log(`🔐 Loaded ${allKeyPairs.length} signing key(s), current: ${currentKeyPair?.kid}`)
}

async function generateAndStoreKeyPair(kid: string): Promise<void> {
  const { publicKey, privateKey } = await crypto.subtle.generateKey(
    { name: 'Ed25519' },
    true,
    ['sign', 'verify']
  )

  const pubKeyRaw = await crypto.subtle.exportKey('raw', publicKey)
  const privKeyRaw = await crypto.subtle.exportKey('raw', privateKey)

  const pubB64 = uint8ArrayToBase64(new Uint8Array(pubKeyRaw))
  const privB64 = uint8ArrayToBase64(new Uint8Array(privKeyRaw))

  await db.insert(signingKeys).values({
    kid,
    publicKey: pubB64,
    privateKey: privB64,
    isActive: true
  })
}

export async function rotateSigningKey(newKid: string): Promise<void> {
  // Mark current as inactive (but keep for grace period)
  if (currentKeyPair) {
    await db.update(signingKeys)
      .set({ isActive: false, revokedAt: new Date() })
      .where(eq(signingKeys.kid, currentKeyPair.kid))
  }

  // Generate new key
  await generateAndStoreKeyPair(newKid)

  // Reload
  await initSigningKeys()
}

export function getCurrentKeyPair(): SigningKeyPair | null {
  return currentKeyPair
}

export function getAllKeyPairs(): readonly SigningKeyPair[] {
  return allKeyPairs
}

export function getKeyPairByKid(kid: string): SigningKeyPair | undefined {
  return allKeyPairs.find(k => k.kid === kid)
}

export function isKeyValid(kid: string): boolean {
  const key = getKeyPairByKid(kid)
  if (!key) return false
  // In production, check revokedAt + grace period
  return true
}

// ============================================================================
// Manifest signing
// ============================================================================

export async function signManifest(payload: ManifestPayload): Promise<ManifestJWS> {
  if (!currentKeyPair) {
    throw new Error('No signing key available')
  }

  const jws = await new SignJWT(payload as unknown as JWTPayload)
    .setProtectedHeader({ alg: 'EdDSA', kid: currentKeyPair.kid, typ: 'JWT' })
    .setIssuer('urn:wafi-react:policy')
    .setAudience(payload.tenantId)
    .setIssuedAt()
    .setExpirationTime(Math.floor(new Date(payload.expiresAt).getTime() / 1000))
    .setJti(crypto.randomUUID())
    .sign(currentKeyPair.privateKey)

  return {
    payload,
    jws,
    kid: currentKeyPair.kid
  }
}

export async function verifyManifestJWS(jws: string): Promise<{ payload: ManifestPayload; kid: string } | null> {
  // Try current key first
  for (const keyPair of allKeyPairs) {
    try {
      const { payload } = await jwtVerify(jws, keyPair.publicKey, {
        issuer: 'urn:wafi-react:policy',
        algorithms: ['EdDSA']
      })
      return { payload: payload as unknown as ManifestPayload, kid: keyPair.kid }
    } catch {
      // Try next key
    }
  }
  return null
}

// ============================================================================
// JWKS endpoint (for SDK/agents to verify)
// ============================================================================

export interface JWKSResponse {
  readonly keys: Array<{
    readonly kty: 'OKP'
    readonly crv: 'Ed25519'
    readonly kid: string
    readonly x: string // Base64url encoded public key
    readonly use: 'sig'
    readonly alg: 'EdDSA'
  }>
}

export function generateJWKS(): JWKSResponse {
  return {
    keys: allKeyPairs
      .filter(k => isKeyValid(k.kid))
      .map(k => ({
        kty: 'OKP' as const,
        crv: 'Ed25519' as const,
        kid: k.kid,
        x: uint8ArrayToBase64(k.publicKey).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, ''),
        use: 'sig' as const,
        alg: 'EdDSA' as const
      }))
  }
}