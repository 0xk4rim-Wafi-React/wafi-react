// wafi-react-api - JWS Ed25519 signing
// Manifest signing, key rotation with 24h grace period.

import { SignJWT, jwtVerify, JWTPayload } from 'jose'
import { createPrivateKey, createPublicKey, type KeyObject } from 'node:crypto'
import { db } from './db.js'
import { signingKeys } from './schema.js'
import { eq, desc, gt, or } from 'drizzle-orm'
import { config } from './config.js'
import type { ManifestPayload } from 'wafi-react-core'

// ============================================================================
// Types
// ============================================================================

export interface SigningKeyPair {
  readonly kid: string
  readonly publicKey: Uint8Array
  readonly privateKey: Uint8Array
  readonly isActive: boolean
  readonly revokedAt: Date | null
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

// Ed25519 keys are stored as base64 DER: PKCS#8 for the private key, SPKI for
// the public key. jose only accepts KeyObject, CryptoKey or JWK, so DER is
// converted here before signing and verification.
function privateKeyObject(der: Uint8Array): KeyObject {
  return createPrivateKey({ key: Buffer.from(der), format: 'der', type: 'pkcs8' })
}

function publicKeyObject(der: Uint8Array): KeyObject {
  return createPublicKey({ key: Buffer.from(der), format: 'der', type: 'spki' })
}

function publicJwkX(der: Uint8Array): string {
  const jwk = publicKeyObject(der).export({ format: 'jwk' }) as { x?: string }
  if (!jwk.x) throw new Error('Invalid Ed25519 public key')
  return jwk.x
}

export async function initSigningKeys(): Promise<void> {
  // Load active keys plus keys still inside the rotation grace window.
  const graceCutoff = new Date(Date.now() - config.KEY_ROTATION_GRACE_HOURS * 60 * 60 * 1000)
  const keys = await db.query.signingKeys.findMany({
    where: or(eq(signingKeys.isActive, true), gt(signingKeys.revokedAt, graceCutoff)),
    orderBy: desc(signingKeys.createdAt)
  })

  allKeyPairs = keys.map((k: typeof signingKeys.$inferSelect) => ({
    kid: k.kid,
    publicKey: base64ToUint8Array(k.publicKey),
    privateKey: base64ToUint8Array(k.privateKey),
    isActive: k.isActive,
    revokedAt: k.revokedAt
  }))

  // Current key is the most recent active key.
  if (allKeyPairs.length > 0) {
    currentKeyPair = allKeyPairs.find(key => key.isActive) ?? allKeyPairs[0] ?? null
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
        privateKey: base64ToUint8Array(newKeys[0].privateKey),
        isActive: newKeys[0].isActive,
        revokedAt: newKeys[0].revokedAt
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

  const pubKeyDer = await crypto.subtle.exportKey('spki', publicKey)
  const privKeyDer = await crypto.subtle.exportKey('pkcs8', privateKey)

  const pubB64 = uint8ArrayToBase64(new Uint8Array(pubKeyDer))
  const privB64 = uint8ArrayToBase64(new Uint8Array(privKeyDer))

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
  if (key.isActive) return true
  if (!key.revokedAt) return false
  const graceMs = config.KEY_ROTATION_GRACE_HOURS * 60 * 60 * 1000
  return Date.now() - key.revokedAt.getTime() < graceMs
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
    .sign(privateKeyObject(currentKeyPair.privateKey))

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
      const { payload } = await jwtVerify(jws, publicKeyObject(keyPair.publicKey), {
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
        x: publicJwkX(k.publicKey),
        use: 'sig' as const,
        alg: 'EdDSA' as const
      }))
  }
}