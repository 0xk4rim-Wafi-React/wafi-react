// wafi-react-sdk - Edge integration handlers
// Nginx config generator, Cloudflare Worker, RPZ webhook receiver.

import type { SDKConfig, EdgeHeaders } from './types'

// ============================================================================
// Nginx configuration generator
// ============================================================================

export interface NginxConfigOptions {
  readonly config: SDKConfig
  readonly upstream: string // e.g., "http://backend:8080"
  readonly listenPort?: number
  readonly serverName?: string
  readonly sslCert?: string
  readonly sslKey?: string
}

export function generateNginxConfig(options: NginxConfigOptions): string {
  const { config, upstream, listenPort = 80, serverName, sslCert, sslKey } = options
  const headers = generateEdgeHeaders(config)
  const isHTTPS = sslCert && sslKey

  let nginxConf = ''

  // HTTP -> HTTPS redirect if SSL configured
  if (isHTTPS) {
    nginxConf += `server {\n`
    nginxConf += `    listen 80;\n`
    if (serverName) nginxConf += `    server_name ${serverName};\n`
    nginxConf += `    return 301 https://$server_name$request_uri;\n`
    nginxConf += `}\n\n`
  }

  // Main server block
  nginxConf += `server {\n`
  nginxConf += `    listen ${listenPort}${isHTTPS ? ' ssl' : ''};\n`
  if (serverName) nginxConf += `    server_name ${serverName};\n`
  if (isHTTPS) {
    nginxConf += `    ssl_certificate ${sslCert};\n`
    nginxConf += `    ssl_certificate_key ${sslKey};\n`
    nginxConf += `    ssl_protocols TLSv1.2 TLSv1.3;\n`
    nginxConf += `    ssl_ciphers HIGH:!aNULL:!MD5;\n`
  }

  // Wafi headers injected on all responses
  nginxConf += `    # Wafi-React headers\n`
  for (const [key, value] of Object.entries(headers)) {
    nginxConf += `    add_header ${key} "${value}" always;\n`
  }

  // Mode-specific logic
  switch (config.mode) {
    case 'observe':
      nginxConf += `\n    # Observe mode: log only\n`
      nginxConf += `    access_log /var/log/nginx/wafi-observe.log wafi_json;\n`
      break

    case 'challenge':
      nginxConf += `\n    # Challenge mode: JS challenge / Turnstile\n`
      nginxConf += `    location /wafi-challenge {\n`
      nginxConf += `        internal;\n`
      nginxConf += `        proxy_pass ${upstream}/wafi-challenge;\n`
      nginxConf += `    }\n`
      nginxConf += `    location / {\n`
      nginxConf += `        # Mirror traffic to challenge endpoint for verification\n`
      nginxConf += `        mirror /wafi-challenge;\n`
      nginxConf += `        proxy_pass ${upstream};\n`
      nginxConf += `    }\n`
      break

    case 'lockdown':
      nginxConf += `\n    # Lockdown mode: return 451\n`
      nginxConf += `    location / {\n`
      nginxConf += `        return 451;\n`
      nginxConf += `        default_type text/html;\n`
      nginxConf += `        return 451 '<!DOCTYPE html><html><head><title>Access Restricted</title></head><body><h1>Access Restricted</h1><p>This site is under security lockdown.</p></body></html>';\n`
      nginxConf += `    }\n`
      break
  }

  nginxConf += `}\n`

  // Log format for observe mode
  nginxConf += `\n# Log format for Wafi observe mode\n`
  nginxConf += `log_format wafi_json escape=json\n`
  nginxConf += `  '{'\n`
  nginxConf += `    "timestamp": "$time_iso8601",\n`
  nginxConf += `    "remote_addr": "$remote_addr",\n`
  nginxConf += `    "request": "$request",\n`
  nginxConf += `    "status": $status,\n`
  nginxConf += `    "body_bytes_sent": $body_bytes_sent,\n`
  nginxConf += `    "request_time": $request_time,\n`
  nginxConf += `    "http_referrer": "$http_referer",\n`
  nginxConf += `    "http_user_agent": "$http_user_agent",\n`
  nginxConf += `    "wafi_key": "${config.key}",\n`
  nginxConf += `    "wafi_mode": "${config.mode}"\n`
  nginxConf += `  '}';\n`

  return nginxConf
}

// ============================================================================
// Cloudflare Worker
// ============================================================================

export interface CloudflareWorkerOptions {
  readonly config: SDKConfig
  readonly kvNamespace?: string // For caching manifests
}

export function generateCloudflareWorker(options: CloudflareWorkerOptions): string {
  const { config } = options
  const headers = generateEdgeHeaders(config)

  return `// Wafi-React Cloudflare Worker
// Mode: ${config.mode}
// Domain: ${config.domain}
// Key: ${config.key}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    const response = await fetch(request)

    // Inject Wafi headers on all responses
    const newHeaders = new Headers(response.headers)
    ${Object.entries(headers).map(([k, v]) => `newHeaders.set('${k}', '${v}')`).join('\n    ')}

    // Mode-specific handling
    switch ('${config.mode}') {
      case 'observe':
        return handleObserve(request, response, newHeaders, env)
      case 'challenge':
        return handleChallenge(request, response, newHeaders, env, ctx)
      case 'lockdown':
        return handleLockdown(request, response, newHeaders)
    }
  }
}

async function handleObserve(request, response, headers, env) {
  // Clone response to read body for logging
  const logData = {
    timestamp: new Date().toISOString(),
    url: request.url,
    method: request.method,
    status: response.status,
    cf: request.cf,
    wafi_key: '${config.key}',
    wafi_mode: '${config.mode}'
  }

  // Async log (don't block response)
  ctx.waitUntil(
    fetch('https://api.wafi-react.local/v1/observe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(logData)
    }).catch(() => {})
  )

  return new Response(response.body, { status: response.status, headers })
}

async function handleChallenge(request, response, headers, env, ctx) {
  // Check for challenge bypass cookie/header
  const bypass = request.headers.get('X-Wafi-Bypass') || request.headers.get('Cookie')?.includes('wafi_verified=true')

  if (bypass) {
    return new Response(response.body, { status: response.status, headers })
  }

  // Check if this is a challenge verification request
  if (url.pathname === '/wafi-challenge' && request.method === 'POST') {
    return handleChallengeVerify(request, env)
  }

  // Return challenge page for HTML requests
  if (request.headers.get('Accept')?.includes('text/html')) {
    return new Response(generateChallengeHTML(), {
      status: 200,
      headers: { ...headers, 'Content-Type': 'text/html' }
    })
  }

  // For API requests, return 403 with challenge info
  return new Response(JSON.stringify({
    error: 'challenge_required',
    message: 'JavaScript challenge required',
    challengeUrl: '/wafi-challenge'
  }), {
    status: 403,
    headers: { ...headers, 'Content-Type': 'application/json' }
  })
}

async function handleChallengeVerify(request, env) {
  // Verify Turnstile token or PoW
  const body = await request.json()
  const { token, nonce } = body

  // Call Wafi API to verify
  const verifyRes = await fetch('https://api.wafi-react.local/v1/challenge/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Wafi-Key': '${config.key}' },
    body: JSON.stringify({ token, nonce, domain: '${config.domain}' })
  })

  if (verifyRes.ok) {
    // Set bypass cookie for 1 hour
    const headers = new Headers()
    headers.set('Set-Cookie', 'wafi_verified=true; Path=/; Max-Age=3600; HttpOnly; Secure; SameSite=Lax')
    return new Response(JSON.stringify({ success: true }), { headers })
  }

  return new Response(JSON.stringify({ error: 'verification_failed' }), { status: 400 })
}

async function handleLockdown(request, response, headers) {
  // Always return 451 for lockdown mode
  return new Response(generateLockdownHTML(), {
    status: 451,
    headers: { ...headers, 'Content-Type': 'text/html', 'Retry-After': '3600' }
  })
}

function generateChallengeHTML() {
  return \`<!DOCTYPE html>
<html>
<head>
  <title>Security Check</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
  <style>
    * { box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #0f0f1a; color: #fff; }
    .container { text-align: center; max-width: 400px; padding: 2rem; }
    h1 { margin-bottom: 0.5rem; }
    p { opacity: 0.7; margin-bottom: 2rem; }
    #turnstile { margin: 0 auto; }
  </style>
</head>
<body>
  <div class="container">
    <h1>Security Check</h1>
    <p>Please verify you are human to continue.</p>
    <div id="turnstile"></div>
  </div>
  <script>
    turnstile.render('#turnstile', {
      sitekey: '0x4AAAAAAAAL9t9JQZgQJ0s',
      theme: 'dark',
      callback: (token) => {
        fetch('/wafi-challenge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token, nonce: '${config.key}' }) // nonce from manifest in production
        }).then(r => {
          if (r.ok) window.location.reload()
        })
      }
    })
  </script>
</body>
</html>\`
}

function generateLockdownHTML() {
  return \`<!DOCTYPE html>
<html>
<head>
  <title>Access Restricted</title>
  <meta name="robots" content="noindex, nofollow">
  <style>
    * { box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #0f0f1a; color: #e8e8e8; text-align: center; padding: 1rem; }
    .container { max-width: 480px; }
    h1 { font-size: 1.75rem; margin: 0 0 0.75rem; }
    p { opacity: 0.8; line-height: 1.6; }
  </style>
</head>
<body>
  <div class="container">
    <h1>Access Restricted</h1>
    <p>This site is currently under security lockdown.</p>
    <p>Revision: \${new URL(request.url).searchParams.get('rev') || 'unknown'}</p>
  </div>
</body>
</html>\`
}
`
}

// ============================================================================
// RPZ Webhook Receiver (for DNS sync)
// ============================================================================

export interface RPZWebhookPayload {
  readonly revisionId: string
  readonly tenantId: string
  readonly zones: readonly {
    readonly name: string
    readonly records: readonly {
      readonly name: string
      readonly type: 'CNAME' | 'A' | 'TXT'
      readonly value: string
      readonly ttl: number
      readonly action: 'nxdomain' | 'drop'
    }[]
  }[]
  readonly expiresAt: string
  readonly signature: string // JWS
}

export interface RPZWebhookHandler {
  readonly verifySignature: (payload: RPZWebhookPayload, publicKey: string) => Promise<boolean>
  readonly applyZone: (zone: RPZWebhookPayload['zones'][0]) => Promise<void>
  readonly healthCheck: () => Promise<{ healthy: boolean; version: string }>
}

export function createRPZWebhookHandler(
  verifyFn: (payload: RPZWebhookPayload, publicKey: string) => Promise<boolean>,
  applyFn: (zone: RPZWebhookPayload['zones'][0]) => Promise<void>,
  healthFn: () => Promise<{ healthy: boolean; version: string }>
): RPZWebhookHandler {
  return {
    verifySignature: verifyFn,
    applyZone: applyFn,
    healthCheck: healthFn
  }
}

// Express/Fastify route handler
export function createRPZWebhookRoute(handler: RPZWebhookHandler) {
  return async (req: any, res: any) => {
    try {
      const payload: RPZWebhookPayload = req.body

      // Verify signature
      const publicKey = process.env.WAFI_RPZ_PUBLIC_KEY
      if (!publicKey) {
        return res.status(500).json({ error: 'Public key not configured' })
      }

      const valid = await handler.verifySignature(payload, publicKey)
      if (!valid) {
        return res.status(401).json({ error: 'Invalid signature' })
      }

      // Check expiry
      if (new Date(payload.expiresAt) < new Date()) {
        return res.status(400).json({ error: 'Manifest expired' })
      }

      // Apply zones
      for (const zone of payload.zones) {
        await handler.applyZone(zone)
      }

      res.json({ success: true, applied: payload.zones.length })
    } catch (error) {
      console.error('RPZ webhook error:', error)
      res.status(500).json({ error: 'Internal error' })
    }
  }
}

// ============================================================================
// Shared edge headers helper
// ============================================================================

export function generateEdgeHeaders(config: SDKConfig, revisionId?: string): EdgeHeaders {
  return {
    'X-Wafi-Key': config.key,
    'X-Wafi-Mode': config.mode,
    ...(revisionId && { 'X-Wafi-Revision': revisionId }),
    ...(config.mode === 'lockdown' && { 'X-Wafi-Protected': 'true' })
  }
}