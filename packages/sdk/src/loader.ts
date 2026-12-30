// wafi-react-sdk - Script tag loader
// Minimal, zero-dependency loader for <script data-wafi-key="..."> integration.

import type { SDKConfig, SDKEvent, EdgeHeaders } from './types'

// Cloudflare Turnstile global
declare const turnstile: {
  render: (selector: string, options: { sitekey: string; theme?: string; callback: (token: string) => void; 'error-callback'?: () => void; 'expired-callback'?: () => void }) => void
  remove: (widgetId: string) => void
} | undefined

// ============================================================================
// Configuration parsing from script tag
// ============================================================================

export function parseScriptConfig(script: HTMLScriptElement): SDKConfig | null {
  const key = script.dataset.wafiKey
  const domain = script.dataset.domain
  const mode = script.dataset.mode as SDKConfig['mode'] | undefined
  const failSafe = script.dataset.failSafe as SDKConfig['failSafe'] | undefined

  if (!key || !domain) {
    console.error('[Wafi SDK] Missing required attributes: data-wafi-key, data-domain')
    return null
  }

  if (!key.startsWith('wafi_live_')) {
    console.error('[Wafi SDK] Invalid key format: must start with wafi_live_')
    return null
  }

  if (!['observe', 'challenge', 'lockdown'].includes(mode || '')) {
    console.error('[Wafi SDK] Invalid mode: must be observe, challenge, or lockdown')
    return null
  }

  return {
    key,
    domain,
    mode: mode || 'observe',
    failSafe: failSafe || 'open',
    endpoint: script.dataset.endpoint
  }
}

// ============================================================================
// Loader lifecycle
// ============================================================================

let initPromise: Promise<void> | null = null
let currentConfig: SDKConfig | null = null
let eventListeners: Set<(event: SDKEvent) => void> = new Set()

export function init(config: SDKConfig): Promise<void> {
  if (initPromise) {
    return initPromise
  }

  currentConfig = config
  initPromise = (async () => {
    emit({ type: 'init', config })

    // Fetch manifest from control plane
    try {
      const manifest = await fetchManifest(config)
      if (manifest) {
        // Apply mode based on manifest
        await applyMode(config.mode, manifest)
      }
    } catch (error) {
      if (config.failSafe === 'closed') {
        // Fail-closed: block on error
        await applyMode('lockdown', {
          revisionId: 'error',
          mode: 'lockdown',
          rules: [],
          allowlist: [],
          expiresAt: new Date(Date.now() + 60000).toISOString(),
          nonce: crypto.randomUUID()
        })
      }
      emit({ type: 'error', error: error as Error })
    }
  })()

  return initPromise
}

export function onEvent(listener: (event: SDKEvent) => void): () => void {
  eventListeners.add(listener)
  return () => eventListeners.delete(listener)
}

function emit(event: SDKEvent): void {
  for (const listener of eventListeners) {
    try {
      listener(event)
    } catch {
      // Ignore listener errors
    }
  }
}

// ============================================================================
// Manifest fetch & mode application
// ============================================================================

interface ManifestResponse {
  readonly revisionId: string
  readonly mode: 'observe' | 'challenge' | 'lockdown'
  readonly rules: readonly { readonly type: string; readonly value: string; readonly action: string }[]
  readonly allowlist: readonly { readonly type: string; readonly value: string }[]
  readonly expiresAt: string
  readonly nonce: string
}

async function fetchManifest(config: SDKConfig): Promise<ManifestResponse | null> {
  const url = `${config.endpoint || 'https://api.wafi-react.local'}/v1/manifest?domain=${encodeURIComponent(config.domain)}&key=${encodeURIComponent(config.key)}`
  const response = await fetch(url, {
    headers: {
      'Accept': 'application/json',
      'X-Wafi-Key': config.key
    }
  })

  if (!response.ok) {
    if (response.status === 404) return null // No policy for this domain
    throw new Error(`Manifest fetch failed: ${response.status}`)
  }

  return response.json()
}

async function applyMode(mode: 'observe' | 'challenge' | 'lockdown', manifest: ManifestResponse): Promise<void> {
  switch (mode) {
    case 'observe':
      // Passive logging only
      console.log('[Wafi SDK] Mode: observe - passive logging active')
      break

    case 'challenge':
      await showChallenge(manifest)
      break

    case 'lockdown':
      await showLockdown(manifest)
      break
  }
}

// ============================================================================
// Challenge mode - JS challenge + Turnstile fallback
// ============================================================================

async function showChallenge(manifest: ManifestResponse): Promise<void> {
  emit({
    type: 'challenge',
    context: {
      timestamp: Date.now(),
      nonce: manifest.nonce,
      referrer: document.referrer,
      userAgent: navigator.userAgent
    }
  })

  // Check if Turnstile is available
  if (typeof turnstile !== 'undefined') {
    await renderTurnstileChallenge(manifest)
    return
  }

  // Fallback: simple JS challenge (proof of work)
  await renderJSChallenge(manifest)
}

async function renderTurnstileChallenge(manifest: ManifestResponse): Promise<void> {
  return new Promise((resolve) => {
    const container = document.createElement('div')
    container.id = 'wafi-challenge'
    container.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      background: rgba(0,0,0,0.8); display: flex; align-items: center; justify-content: center; z-index: 2147483647;
      font-family: system-ui, sans-serif; color: white;
    `
    container.innerHTML = `
      <div style="text-align: center; max-width: 400px; padding: 2rem;">
        <h1 style="margin-bottom: 1rem;">Security Check</h1>
        <p style="margin-bottom: 2rem; opacity: 0.8;">Please verify you are human to continue.</p>
        <div id="wafi-turnstile"></div>
      </div>
    `
    document.body.appendChild(container)

    // @ts-ignore - turnstile global
    turnstile.render('#wafi-turnstile', {
      sitekey: '0x4AAAAAAAAL9t9JQZgQJ0s', // Demo key - replace with real
      theme: 'dark',
      callback: (token: string) => {
        // Verify token with backend
        verifyChallengeToken(token, manifest.nonce).then(valid => {
          if (valid) {
            document.body.removeChild(container)
            emit({ type: 'allow', reason: 'turnstile_verified' })
            resolve()
          } else {
            emit({ type: 'error', error: new Error('Challenge verification failed') })
          }
        })
      },
      'expired-callback': () => {
        emit({ type: 'error', error: new Error('Challenge expired') })
      }
    })
  })
}

async function renderJSChallenge(manifest: ManifestResponse): Promise<void> {
  // Simple proof-of-work challenge
  const target = Array(4).fill('0').join('') // 4 leading zeros
  let nonce = 0
  const start = Date.now()

  while (true) {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${manifest.nonce}:${nonce}`))
    const hex = Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('')
    if (hex.startsWith(target)) break
    nonce++
    if (Date.now() - start > 30000) break // 30s timeout
  }

  // Verify with backend
  const valid = await verifyChallengeToken(`pow:${nonce}`, manifest.nonce)
  if (valid) {
    emit({ type: 'allow', reason: 'pow_verified' })
  } else {
    emit({ type: 'error', error: new Error('Challenge verification failed') })
  }
}

async function verifyChallengeToken(token: string, nonce: string): Promise<boolean> {
  // In production, call backend to verify
  // For now, always return true for demo
  return true
}

// ============================================================================
// Lockdown mode - 451 + static page
// ============================================================================

async function showLockdown(manifest: ManifestResponse): Promise<void> {
  emit({
    type: 'lockdown',
    context: {
      revisionId: manifest.revisionId,
      reason: manifest.rules.find(r => r.action === 'lockdown')?.value || 'Security policy',
      retryAfter: Math.max(0, Math.floor((new Date(manifest.expiresAt).getTime() - Date.now()) / 1000))
    }
  })

  document.body.innerHTML = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Access Restricted</title>
      <meta name="robots" content="noindex, nofollow">
      <style>
        body { font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #1a1a2e; color: #eee; text-align: center; }
        .container { max-width: 500px; padding: 2rem; }
        h1 { font-size: 2.5rem; margin-bottom: 1rem; }
        p { opacity: 0.8; line-height: 1.6; }
        .revision { font-family: monospace; font-size: 0.875rem; opacity: 0.5; margin-top: 2rem; }
      </style>
    </head>
    <body>
      <div class="container">
        <h1>Access Restricted</h1>
        <p>This site is currently under security lockdown.</p>
        <p>Reason: ${manifest.rules.find(r => r.action === 'lockdown')?.value || 'Security policy'}</p>
        <div class="revision">Revision: ${manifest.revisionId}</div>
      </div>
    </body>
    </html>
  `

  // Set response headers via meta tags (for documentation)
  document.head.insertAdjacentHTML('beforeend', `
    <meta http-equiv="X-Wafi-Protected" content="true">
    <meta http-equiv="X-Wafi-Revision" content="${manifest.revisionId}">
  `)
}