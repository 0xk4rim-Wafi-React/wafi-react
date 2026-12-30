// wafi-react-sdk - Mode implementations
// observe | challenge | lockdown logic.

import type { SDKConfig } from './types'

// Cloudflare Turnstile global
declare const turnstile: {
  render: (selector: string, options: { sitekey: string; theme?: string; callback: (token: string) => void; 'error-callback'?: () => void; 'expired-callback'?: () => void }) => void
  remove: (widgetId: string) => void
} | undefined

interface ManifestResponse {
  readonly revisionId: string
  readonly mode: 'observe' | 'challenge' | 'lockdown'
  readonly rules: readonly { readonly type: string; readonly value: string; readonly action: string }[]
  readonly allowlist: readonly { readonly type: string; readonly value: string }[]
  readonly expiresAt: string
  readonly nonce: string
}

// ============================================================================
// Observe mode - passive logging
// ============================================================================

export interface ObserveEvent {
  readonly type: 'request' | 'response' | 'error'
  readonly url: string
  readonly method: string
  readonly status?: number
  readonly latencyMs?: number
  readonly timestamp: number
  readonly matchedRule?: {
    readonly id: string
    readonly type: string
    readonly action: string
  }
}

let observeBuffer: ObserveEvent[] = []
const MAX_BUFFER = 1000

export function observeLog(event: ObserveEvent): void {
  observeBuffer.push(event)
  if (observeBuffer.length > MAX_BUFFER) {
    observeBuffer.shift()
  }
  // In production, batch send to collector
  if (observeBuffer.length % 100 === 0) {
    flushObserveBuffer()
  }
}

export function flushObserveBuffer(): void {
  if (observeBuffer.length === 0) return
  const payload = [...observeBuffer]
  observeBuffer = []
  // navigator.sendBeacon or fetch with keepalive
  navigator.sendBeacon('/wafi/observe', JSON.stringify(payload))
}

export function getObserveBuffer(): readonly ObserveEvent[] {
  return [...observeBuffer]
}

// ============================================================================
// Challenge mode - JS challenge + Turnstile
// ============================================================================

export interface ChallengeResult {
  readonly verified: boolean
  readonly token?: string
  readonly method: 'turnstile' | 'pow'
  readonly durationMs: number
}

export async function runChallenge(config: SDKConfig, manifest: ManifestResponse): Promise<ChallengeResult> {
  const start = Date.now()

  // Try Turnstile first
  if (typeof turnstile !== 'undefined') {
    try {
      const token = await new Promise<string>((resolve, reject) => {
        // @ts-ignore
        turnstile.render('#wafi-turnstile', {
          sitekey: '0x4AAAAAAAAL9t9JQZgQJ0s',
          theme: 'dark',
          callback: resolve,
          'error-callback': reject,
          'expired-callback': () => reject(new Error('Expired'))
        })
      })
      return { verified: true, token, method: 'turnstile', durationMs: Date.now() - start }
    } catch {
      // Fall through to PoW
    }
  }

  // Proof of work fallback
  const target = '0000'
  let nonce = 0
  while (true) {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${manifest.nonce}:${nonce}`))
    const hex = Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('')
    if (hex.startsWith(target)) break
    nonce++
    if (Date.now() - start > 30000) throw new Error('Challenge timeout')
  }

  return { verified: true, token: `pow:${nonce}`, method: 'pow', durationMs: Date.now() - start }
}

// ============================================================================
// Lockdown mode - 451 Unavailable For Legal Reasons
// ============================================================================

export interface LockdownPageProps {
  readonly revisionId: string
  readonly reason: string
  readonly retryAfter: number
  readonly mode: 'challenge' | 'lockdown'
}

export function generateLockdownHTML(props: LockdownPageProps): string {
  return `<!DOCTYPE html>
<html>
<head>
  <title>Access Restricted</title>
  <meta name="robots" content="noindex, nofollow">
  <meta http-equiv="X-Wafi-Protected" content="true">
  <meta http-equiv="X-Wafi-Revision" content="${props.revisionId}">
  <meta http-equiv="Retry-After" content="${props.retryAfter}">
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      display: flex; align-items: center; justify-content: center;
      min-height: 100vh; margin: 0;
      background: #0f0f1a; color: #e8e8e8;
      text-align: center; padding: 1rem;
    }
    .container { max-width: 480px; }
    .icon { font-size: 4rem; margin-bottom: 1rem; }
    h1 { font-size: 1.75rem; font-weight: 600; margin: 0 0 0.75rem; }
    p { color: #a0a0b0; line-height: 1.6; margin: 0 0 1.5rem; }
    .details {
      background: #1a1a2e; border-radius: 8px; padding: 1rem;
      text-align: left; font-size: 0.875rem; color: #888;
    }
    .detail-row { display: flex; justify-content: space-between; margin: 0.5rem 0; }
    .detail-label { color: #666; }
    .detail-value { font-family: monospace; color: #fff; }
    .retry { margin-top: 1.5rem; font-size: 0.875rem; color: #666; }
  </style>
</head>
<body>
  <div class="container">
    <div class="icon">🔒</div>
    <h1>Access Restricted</h1>
    <p>This site is currently under security lockdown.</p>
    <div class="details">
      <div class="detail-row"><span class="detail-label">Reason</span><span class="detail-value">${escapeHtml(props.reason)}</span></div>
      <div class="detail-row"><span class="detail-label">Revision</span><span class="detail-value">${props.revisionId}</span></div>
      <div class="detail-row"><span class="detail-label">Mode</span><span class="detail-value">${props.mode}</span></div>
      <div class="detail-row"><span class="detail-label">Retry After</span><span class="detail-value">${props.retryAfter}s</span></div>
    </div>
    <p class="retry">The restriction will be lifted automatically in ${props.retryAfter} seconds.</p>
  </div>
</body>
</html>`
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

// ============================================================================
// Mode factory
// ============================================================================

export function createModeHandler(config: SDKConfig) {
  return {
    observe: {
      log: observeLog,
      flush: flushObserveBuffer,
      getBuffer: getObserveBuffer
    },
    challenge: {
      run: (manifest: ManifestResponse) => runChallenge(config, manifest)
    },
    lockdown: {
      generateHTML: (manifest: ManifestResponse) => generateLockdownHTML({
        revisionId: manifest.revisionId,
        reason: manifest.rules.find((r: { action: string; value: string }) => r.action === 'lockdown')?.value || 'Security policy',
        retryAfter: Math.max(0, Math.floor((new Date(manifest.expiresAt).getTime() - Date.now()) / 1000)),
        mode: 'lockdown' as 'challenge' | 'lockdown'
      })
    }
  }
}