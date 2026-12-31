// wafi-console - OIDC callback

import { useEffect, useState } from 'react'
import { readOidcSession } from '../oidc'

export function OidcCallback() {
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const code = params.get('code')
    const state = params.get('state')
    const session = readOidcSession()

    if (!code || !state || !session) {
      setError('Missing OIDC callback parameters')
      return
    }
    if (state !== session.state) {
      setError('OIDC state mismatch')
      return
    }

    fetch('/api/v1/auth/oidc/exchange', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        codeVerifier: session.verifier,
        redirectUri: session.redirectUri,
        nonce: session.nonce
      })
    })
      .then(async response => {
        const data = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`)
        localStorage.setItem('wafi_token', data.token)
        sessionStorage.removeItem('wafi_oidc')
        window.location.replace('/dashboard')
      })
      .catch(err => setError(err instanceof Error ? err.message : 'OIDC login failed'))
  }, [])

  return (
    <div className="login-shell">
      <div className="login-card">
        <p className="login-brand">WAFI//REACT</p>
        <h1 className="login-form-title">{error ? 'Sign-in failed' : 'Completing sign-in'}</h1>
        {error ? (
          <>
            <p className="login-error">{error}</p>
            <a href="/login" className="login-submit" style={{ textAlign: 'center' }}>Back to login</a>
          </>
        ) : (
          <p className="login-form-sub">Verifying the identity provider response.</p>
        )}
      </div>
    </div>
  )
}
