// wafi-console - OIDC PKCE helpers

export interface OidcConfig {
  enabled: boolean
  authorizationEndpoint?: string
  clientId?: string
  scopes?: string
  redirectUri?: string
}

interface OidcSession {
  verifier: string
  state: string
  nonce: string
  redirectUri: string
}

function base64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function randomValue(bytes = 32): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(bytes)))
}

async function challengeFor(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return base64Url(new Uint8Array(digest))
}

export function readOidcSession(): OidcSession | null {
  const raw = sessionStorage.getItem('wafi_oidc')
  if (!raw) return null
  try {
    return JSON.parse(raw) as OidcSession
  } catch {
    return null
  }
}

export async function startOidc(config: OidcConfig): Promise<void> {
  if (!config.authorizationEndpoint || !config.clientId || !config.redirectUri) {
    throw new Error('OIDC is not configured')
  }

  const verifier = randomValue(64)
  const challenge = await challengeFor(verifier)
  const state = randomValue(24)
  const nonce = randomValue(24)

  sessionStorage.setItem('wafi_oidc', JSON.stringify({
    verifier,
    state,
    nonce,
    redirectUri: config.redirectUri
  }))

  const url = new URL(config.authorizationEndpoint)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('client_id', config.clientId)
  url.searchParams.set('redirect_uri', config.redirectUri)
  url.searchParams.set('scope', config.scopes ?? 'openid profile email')
  url.searchParams.set('state', state)
  url.searchParams.set('nonce', nonce)
  url.searchParams.set('code_challenge', challenge)
  url.searchParams.set('code_challenge_method', 'S256')

  window.location.assign(url.toString())
}
