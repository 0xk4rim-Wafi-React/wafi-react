// End-to-end API journey: create, validate, finalize, canary, promote,
// WebAuthn-gated rollback, agent API key and signing key rotation.
//
// Requires a reachable API and PostgreSQL database (see CI "journey" job).
// Usage: pnpm --filter wafi-react-api exec tsx scripts/journey.ts

import postgres from 'postgres'
import { SignJWT } from 'jose'
import { eq } from 'drizzle-orm'
import { closeDb, db } from '../src/db.js'
import { users } from '../src/schema.js'
import { normalizeWebAuthnCredentials } from '../src/credentials.js'

const apiUrl = process.env.API_URL ?? 'http://127.0.0.1:3000'
const databaseUrl = process.env.DATABASE_URL
const jwtSecret = process.env.JWT_SECRET
const jwtIssuer = process.env.JWT_ISSUER ?? 'wafi-react'
const jwtAudience = process.env.JWT_AUDIENCE ?? 'wafi-react-api'
const credentialId = 'journey-credential'

if (!databaseUrl) throw new Error('DATABASE_URL is required')
if (!jwtSecret) throw new Error('JWT_SECRET is required')

const sql = postgres(databaseUrl, { max: 1 })

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`journey failed: ${message}`)
}

async function request(
  method: string,
  path: string,
  options: { token?: string; apiKey?: string; body?: unknown } = {}
) {
  const headers: Record<string, string> = {}
  if (options.token) headers.Authorization = `Bearer ${options.token}`
  if (options.apiKey) headers['X-API-Key'] = options.apiKey
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  const response = await fetch(`${apiUrl}${path}`, {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  })
  const text = await response.text()
  let data: any = null
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  return { status: response.status, data }
}

function pass(label: string) {
  console.log(`PASS ${label}`)
}

async function main() {
  const login = await request('POST', '/api/v1/auth/login', {
    body: { email: 'admin@demo.local', password: 'admin123' }
  })
  check(login.status === 200 && login.data?.token, `login returned ${login.status}`)
  const token = login.data.token as string
  const userId = login.data.user.id as string
  pass('login')

  const name = `Journey ${Date.now()}`
  const policyInput = {
    name,
    ttlSec: 1800,
    scopes: [{ name: 'lab-dmz', type: 'dns', targets: ['journey.wafi.local'] }],
    rules: [{ type: 'rpz', value: 'journey-malware.example', action: 'nxdomain', severity: 'high' }],
    allowlist: [
      { type: 'domain', value: 'auth.example.com', reason: 'Authentication', source: 'api' },
      { type: 'domain', value: 'ntp.example.com', reason: 'Time sync', source: 'api' },
      { type: 'domain', value: 'monitoring.example.com', reason: 'Monitoring', source: 'api' },
      { type: 'domain', value: 'payments.example.com', reason: 'Payment', source: 'api' }
    ]
  }

  const create = await request('POST', '/api/v1/policies', { token, body: policyInput })
  check(create.status === 201 || create.status === 200, `create returned ${create.status}: ${JSON.stringify(create.data)}`)
  check(create.data?.id && create.data.status === 'draft', 'created policy is not a draft')
  const policyId = create.data.id as string
  pass('create policy')

  const validate = await request('POST', `/api/v1/policies/${policyId}/validate`, { token })
  check(validate.status === 200 && validate.data?.valid === true, `validate returned ${validate.status}: ${JSON.stringify(validate.data)}`)
  pass('validate policy')

  const finalize = await request('POST', `/api/v1/policies/${policyId}/finalize`, { token })
  check(finalize.status === 200 && finalize.data?.revisionId, `finalize returned ${finalize.status}: ${JSON.stringify(finalize.data)}`)
  const revisionId = finalize.data.revisionId as string
  pass('finalize revision')

  const canary = await request('POST', `/api/v1/policies/${policyId}/deploy-canary`, {
    token,
    body: { revisionId }
  })
  check(canary.status === 200, `canary returned ${canary.status}: ${JSON.stringify(canary.data)}`)
  pass('deploy canary')

  const promoted = await request('POST', `/api/v1/policies/${policyId}/promote-global`, {
    token,
    body: { revisionId }
  })
  check(promoted.status === 200, `promote returned ${promoted.status}: ${JSON.stringify(promoted.data)}`)
  const current = await request('GET', `/api/v1/policies/${policyId}`, { token })
  check(current.status === 200 && current.data.status === 'active', 'policy is not active after promote')
  pass('promote global')

  // An older revision becomes the rollback target.
  const [older] = await sql<{ id: string }[]>`
    insert into revisions (policy_id, rules_hash, scopes_hash, allowlist_hash, manifest_jws, status, created_at)
    select policy_id, rules_hash, scopes_hash, allowlist_hash, manifest_jws, 'active', created_at - interval '1 hour'
    from revisions where id = ${revisionId}
    returning id
  `
  check(older?.id, 'could not create rollback target')

  // Register a synthetic credential for the approver so validateRollbackRequest
  // accepts the WebAuthn proof. The browser journey covers a real assertion.
  const userRow = await db.query.users.findFirst({ where: eq(users.id, userId) })
  if (!userRow) throw new Error('journey failed: approver not found')
  const credentials = normalizeWebAuthnCredentials(userRow.webauthnCredentials)
  if (!credentials.some(entry => entry.id === credentialId)) {
    credentials.push({ id: credentialId, publicKey: 'journey', counter: 0 })
    await db.update(users).set({ webauthnCredentials: credentials }).where(eq(users.id, userId))
  }

  const webauthnToken = await new SignJWT({
    purpose: 'webauthn',
    tenant_id: login.data.user.tenantId,
    credentialId
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuer(jwtIssuer)
    .setAudience(jwtAudience)
    .setExpirationTime('5m')
    .sign(new TextEncoder().encode(jwtSecret))

  const rollback = await request('POST', `/api/v1/policies/${policyId}/rollback`, {
    token,
    body: {
      revisionId,
      targetRevisionId: older.id,
      confirmKeyword: 'ROLLBACK',
      webauthnCredentialId: credentialId,
      webauthnToken
    }
  })
  check(rollback.status === 200, `rollback returned ${rollback.status}: ${JSON.stringify(rollback.data)}`)
  const afterRollback = await request('GET', `/api/v1/policies/${policyId}`, { token })
  check(afterRollback.data.currentRevisionId === older.id, 'policy current revision did not move to the target')
  pass('webauthn rollback')

  const audit = await sql<{ count: string }[]>`
    select count(*)::text as count from audit_entries
    where action = 'rollback' and revision_id = ${revisionId}
  `
  check(Number(audit[0]?.count) >= 1, 'rollback audit entry missing')
  pass('rollback audit')

  const agentKey = await request('POST', '/api/v1/admin/api-keys', {
    token,
    body: { name: `journey-${Date.now()}` }
  })
  check(agentKey.status === 201 || agentKey.status === 200, `api key returned ${agentKey.status}`)
  check(typeof agentKey.data?.key === 'string' && agentKey.data.key.startsWith('wafi_live_'), 'agent key missing')
  const key = agentKey.data.key as string
  const agentPolicy = await request('GET', '/api/v1/agents/policy', { apiKey: key })
  check(agentPolicy.status === 200 && agentPolicy.data?.id, 'agent policy endpoint rejected the key')
  const agentAllowlist = await request('GET', '/api/v1/agents/allowlist', { apiKey: key })
  check(agentAllowlist.status === 200 && Array.isArray(agentAllowlist.data), 'agent allowlist endpoint rejected the key')
  const manifest = await request('GET', '/api/v1/manifest', { apiKey: key })
  check(manifest.status === 200 && typeof manifest.data?.revisionId === 'string', `manifest returned ${manifest.status}: ${JSON.stringify(manifest.data)}`)
  pass('agent api key')

  const kid = `journey-${Date.now()}`
  const rotate = await request('POST', '/api/v1/admin/keys/rotate', { token, body: { kid } })
  check(rotate.status === 200, `rotate returned ${rotate.status}: ${JSON.stringify(rotate.data)}`)
  const jwks = await request('GET', '/.well-known/jwks.json')
  check(jwks.status === 200 && jwks.data?.keys?.some((entry: any) => entry.kid === kid), 'rotated key missing from JWKS')
  pass('signing key rotation')

  await sql`delete from policies where id = ${policyId}`
  await sql`delete from api_keys where id = ${agentKey.data.apiKey.id}`
  pass('cleanup')

  console.log('JOURNEY OK')
}

main()
  .catch(error => {
    console.error(`JOURNEY FAILED: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  })
  .finally(async () => {
    await sql.end({ timeout: 5 })
    await closeDb()
  })
