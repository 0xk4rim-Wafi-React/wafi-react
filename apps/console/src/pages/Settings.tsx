// wafi-console - Settings page

import { useEffect, useState } from 'react'
import { startRegistration } from '@simplewebauthn/browser'
import { jwksApi } from '../api/client'

export function Settings() {
  const [jwks, setJwks] = useState<any>(null)
  const [loadingJwks, setLoadingJwks] = useState(false)
  const [activeTab, setActiveTab] = useState<'general' | 'keys' | 'security' | 'integrations'>('general')

  async function loadJWKS() {
    setLoadingJwks(true)
    try {
      const data = await jwksApi.get()
      setJwks(data)
    } catch (error) {
      console.error('Failed to load JWKS:', error)
    } finally {
      setLoadingJwks(false)
    }
  }

  return (
    <div className="settings-page">
      <header className="page-hero">
        <div>
          <p className="eyebrow">System</p>
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">Tenant identity, signing keys and edge integrations.</p>
        </div>
        <div className="hero-chips">
          <span className="chip">Control plane</span>
        </div>
      </header>

      <div className="border-b border mb-6">
        <nav className="flex gap-1" role="tablist">
          {['general', 'keys', 'security', 'integrations'].map(tab => (
            <button
              key={tab}
              role="tab"
              aria-selected={activeTab === tab}
              className={`px-4 py-2 text-sm font-medium rounded-t transition-colors ${
                activeTab === tab
                  ? 'bg-tertiary text-accent border-b-2 border-accent'
                  : 'text-secondary hover:text-primary hover:bg-tertiary'
              }`}
              onClick={() => setActiveTab(tab as any)}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </nav>
      </div>

      <div className="bg-secondary rounded border p-6" role="tabpanel">
        {activeTab === 'general' && <GeneralSettings />}
        {activeTab === 'keys' && <KeysSettings jwks={jwks} loading={loadingJwks} onLoad={loadJWKS} />}
        {activeTab === 'security' && <SecuritySettings />}
        {activeTab === 'integrations' && <IntegrationsSettings />}
      </div>
    </div>
  )
}

function GeneralSettings() {
  return (
    <div className="max-w-2xl space-y-6">
      <section>
        <h2 className="font-bold mb-4">Tenant Information</h2>
        <div className="space-y-3">
          <SettingRow label="Tenant ID" value="tenant_1" copyable />
          <SettingRow label="Name" value="Wafi-React Demo" />
          <SettingRow label="Plan" value="Enterprise" />
        </div>
      </section>

      <section>
        <h2 className="font-bold mb-4">API Configuration</h2>
        <div className="space-y-3">
          <SettingRow label="API Base URL" value="https://api.wafi-react.local" copyable />
          <SettingRow label="WebSocket URL" value="wss://api.wafi-react.local" copyable />
          <SettingRow label="JWKS Endpoint" value="https://api.wafi-react.local/.well-known/jwks.json" copyable />
        </div>
      </section>

      <section>
        <h2 className="font-bold mb-4">Default Policy Settings</h2>
        <div className="space-y-3">
          <SettingRow label="Default TTL" value="3600s (1 hour)" />
          <SettingRow label="Max TTL" value="86400s (24 hours)" />
          <SettingRow label="Min TTL" value="300s (5 minutes)" />
          <SettingRow label="Survival Allowlist Required" value="Yes (4 critical types)" />
        </div>
      </section>
    </div>
  )
}

function KeysSettings({ jwks, loading, onLoad }: { jwks: any; loading: boolean; onLoad: () => void }): JSX.Element {
  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">JWS Signing Keys (JWKS)</h2>
        <button className="px-3 py-1 border border rounded text-sm hover:bg-tertiary" onClick={onLoad} disabled={loading}>
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      {!jwks ? (
        <p className="text-muted">Click Refresh to load JWKS</p>
      ) : (
        <div className="space-y-4">
          {jwks.keys?.map((key: any, i: number) => (
            <div key={i} className="bg-tertiary rounded border p-4 font-mono text-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium">{key.kid}</span>
                <span className="px-2 py-0.5 rounded text-xs bg-accent/20 text-accent">{key.alg}</span>
              </div>
              <div className="space-y-1 text-muted">
                <div><strong>kty:</strong> {key.kty}</div>
                <div><strong>crv:</strong> {key.crv}</div>
                <div><strong>use:</strong> {key.use}</div>
                <div className="truncate"><strong>x:</strong> {key.x}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function IntegrationsSettings() {
  return (
    <div className="max-w-2xl space-y-6">
      <section>
        <h2 className="font-bold mb-4">Edge Agents</h2>
        <div className="space-y-3">
          <IntegrationCard
            name="RPZ Sync"
            description="Authoritative DNS firewall via Response Policy Zones"
            status="configured"
            config={{ zones: 'rpz.wafi.local', refresh: '60s' }}
          />
          <IntegrationCard
            name="DoH/DoT"
            description="Encrypted DNS with policy enforcement"
            status="available"
            config={{ doh: ':853', dot: ':853' }}
          />
          <IntegrationCard
            name="Edge (JS Challenge)"
            description="HTTP/TLS termination with challenge/lockdown modes"
            status="available"
            config={{ listen: ':8080' }}
          />
        </div>
      </section>

      <section>
        <h2 className="font-bold mb-4">SIEM / Observability</h2>
        <div className="space-y-3">
          <IntegrationCard
            name="SSE Metrics Stream"
            description="Real-time sparklines (1Hz) and alerts"
            status="active"
            config={{ endpoint: '/api/v1/metrics/stream' }}
          />
          <IntegrationCard
            name="Audit Log API"
            description="Immutable audit trail for compliance"
            status="active"
            config={{ endpoint: '/api/v1/audit' }}
          />
        </div>
      </section>

      <section>
        <h2 className="font-bold mb-4">Authentication</h2>
        <div className="space-y-3">
          <IntegrationCard
            name="OIDC / SSO"
            description="OpenID Connect for console authentication"
            status="configured"
            config={{ issuer: 'https://auth.example.com' }}
          />
          <IntegrationCard
            name="WebAuthn"
            description="Hardware security keys for rollback approval"
            status="active"
            config={{ rpId: 'wafi-react.local' }}
          />
        </div>
      </section>
    </div>
  )
}

function SettingRow({ label, value, copyable }: { label: string; value: string; copyable?: boolean }) {
  return (
    <div className="flex items-center justify-between p-3 bg-tertiary rounded">
      <div>
        <p className="text-xs text-muted">{label}</p>
        <p className="font-mono text-sm">{value}</p>
      </div>
      {copyable && (
        <button className="px-2 py-1 text-xs text-secondary hover:text-primary" onClick={() => navigator.clipboard.writeText(value)}>
          Copy
        </button>
      )}
    </div>
  )
}

function IntegrationCard({ name, description, status, config }: { name: string; description: string; status: string; config: Record<string, any> }) {
  const statusColors: Record<string, string> = {
    active: 'text-accent',
    configured: 'text-info',
    available: 'text-muted',
    error: 'text-danger'
  }

  const statusLabels: Record<string, string> = {
    active: 'ACTIVE', configured: 'CONFIGURED', available: 'AVAILABLE', error: 'ERROR'
  }

  return (
    <div className="p-4 bg-tertiary rounded border">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-medium">{name}</h3>
            <span className={`px-2 py-0.5 rounded text-xs font-medium ${statusColors[status] || ''} bg-current/20`}>
              {statusLabels[status] || status}
            </span>
          </div>
          <p className="text-sm text-secondary">{description}</p>
        </div>
        <details className="text-sm">
          <summary className="text-muted cursor-pointer">Config</summary>
          <pre className="mt-2 p-2 bg-secondary rounded text-xs overflow-x-auto">{JSON.stringify(config, null, 2)}</pre>
        </details>
      </div>
    </div>
  )
}
function SecuritySettings() {
  const [credentials, setCredentials] = useState<Array<{ id: string; counter: number }>>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)

  const token = () => localStorage.getItem('wafi_token')

  async function load() {
    try {
      const response = await fetch('/api/v1/auth/me', {
        headers: token() ? { Authorization: `Bearer ${token()}` } : {}
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const data = await response.json()
      setCredentials(data.user?.webauthnCredentials ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load credentials')
    }
  }

  useEffect(() => {
    load()
  }, [])

  async function register() {
    setBusy(true)
    setError(null)
    setOk(null)
    try {
      const optionsResponse = await fetch('/api/v1/auth/webauthn/register/options', {
        method: 'POST',
        headers: token() ? { Authorization: `Bearer ${token()}` } : {}
      })
      if (!optionsResponse.ok) throw new Error(`Options failed: ${optionsResponse.status}`)
      const options = await optionsResponse.json()

      const registration = await startRegistration({ optionsJSON: options })
      const verifyResponse = await fetch('/api/v1/auth/webauthn/register/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token() ? { Authorization: `Bearer ${token()}` } : {})
        },
        body: JSON.stringify({ response: registration })
      })
      const data = await verifyResponse.json().catch(() => ({}))
      if (!verifyResponse.ok) throw new Error(data.error || `Verify failed: ${verifyResponse.status}`)

      setOk('Security key registered')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <section className="security-panel">
        <div>
          <h2 className="font-bold">Security keys</h2>
          <p className="text-sm text-secondary mt-1">
            WebAuthn is required for rollback. Register a hardware key or passkey on this device.
          </p>
        </div>
        <button className="security-button" onClick={register} disabled={busy}>
          {busy ? 'Waiting for authenticator...' : 'Register security key'}
        </button>
        {error && <p className="security-error">{error}</p>}
        {ok && <p className="security-ok">{ok}</p>}
      </section>

      <section className="security-panel">
        <h2 className="font-bold">Registered credentials</h2>
        {credentials.length === 0 ? (
          <p className="text-sm text-muted">No credential registered.</p>
        ) : (
          <ul className="security-list">
            {credentials.map(credential => (
              <li key={credential.id}>
                <span className="font-mono text-xs">{credential.id.slice(0, 24)}...</span>
                <span className="text-xs text-muted">counter {credential.counter}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted mt-3">Localhost or HTTPS is required by the WebAuthn API.</p>
      </section>
    </div>
  )
}
