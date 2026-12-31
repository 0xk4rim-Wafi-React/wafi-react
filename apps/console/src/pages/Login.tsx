// wafi-console - Login page

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.tsx'
import { startOidc, type OidcConfig } from '../oidc'

export function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const [email, setEmail] = useState('admin@demo.local')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [oidc, setOidc] = useState<OidcConfig | null>(null)

  useEffect(() => {
    fetch('/api/v1/auth/oidc/config')
      .then(response => response.json())
      .then((config: OidcConfig) => setOidc(config))
      .catch(() => setOidc(null))
  }, [])

  if (user) return <Navigate to="/dashboard" replace />

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login(email.trim(), password)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-shell">
      <motion.section
        className="login-visual"
        initial={reduce ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduce ? 0 : 0.55, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="login-badge">
          <span className="dot" />
          Secure console // v2027
        </div>

        <h1 className="login-headline">
          Iron Dome
          <span>Control Plane</span>
        </h1>

        <p className="login-sub">
          Declarative DNS firewall with survival allowlist, signed manifests and
          zero-downtime deployment. One policy, four signed enforcement artefacts.
        </p>

        <ul className="login-features">
          <li>JWS Ed25519 signed manifests verified via JWKS</li>
          <li>WebAuthn double-confirmation rollback</li>
          <li>Survival allowlist enforced before any block</li>
          <li>1 Hz telemetry and immutable audit trail</li>
        </ul>
      </motion.section>

      <motion.form
        className="login-card"
        onSubmit={onSubmit}
        initial={reduce ? false : { opacity: 0, y: 22, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: reduce ? 0 : 0.6, delay: reduce ? 0 : 0.08, ease: [0.22, 1, 0.36, 1] }}
      >
        <div>
          <p className="login-brand">WAFI//REACT</p>
          <h2 className="login-form-title">Authenticate</h2>
          <p className="login-form-sub">Access the control plane with your operator credentials.</p>
        </div>

        <label className="login-field">
          <span>Email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="username"
            required
          />
        </label>

        <label className="login-field">
          <span>Password</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            autoFocus
            required
          />
        </label>

        {error && <p className="login-error">{error}</p>}

        <motion.button
          className="login-submit"
          type="submit"
          disabled={busy}
          whileHover={reduce ? undefined : { y: -1 }}
          whileTap={reduce ? undefined : { scale: 0.985 }}
          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        >
          {busy ? 'Authenticating...' : 'Enter control plane'}
          <span aria-hidden="true">→</span>
        </motion.button>

        <p className="login-hint">Demo: admin@demo.local / admin123</p>

        {oidc?.enabled && (
          <button
            type="button"
            className="login-sso"
            onClick={() => startOidc(oidc).catch(err => setError(err instanceof Error ? err.message : 'SSO failed'))}
          >
            Continue with SSO
          </button>
        )}

        <div className="login-footer">
          <span>HS256 · 12h</span>
          <span>Rate limited</span>
        </div>
      </motion.form>
    </div>
  )
}
