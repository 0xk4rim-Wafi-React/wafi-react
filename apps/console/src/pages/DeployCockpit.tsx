// wafi-console - Deploy Cockpit
// TTL countdown, sparklines, rollback button with WebAuthn.

import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { policiesApi } from '../api/client'

interface SparklinePoint {
  timestamp: string
  blockedCount: number
  nxdomainCount: number
  httpErrors: number
  latencyP50: number
  latencyP95: number
  falsePositiveEstimate: number
}

export function DeployCockpit() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [policy, setPolicy] = useState<any>(null)
  const [revision, setRevision] = useState<any>(null)
  const [metrics, setMetrics] = useState<SparklinePoint[]>([])
  const [ttlRemaining, setTtlRemaining] = useState(0)
  const [connected, setConnected] = useState(false)
  const [eventSource, setEventSource] = useState<EventSource | null>(null)
  const [loading, setLoading] = useState(true)
  const [rollingBack, setRollingBack] = useState(false)

  useEffect(() => {
    if (id) loadData()
    return () => eventSource?.close()
  }, [id])

  async function loadData() {
    try {
      const policyData = await policiesApi.get(id!)
      setPolicy(policyData)

      if (policyData.currentRevisionId) {
        // In production, fetch revision details
        setRevision({ id: policyData.currentRevisionId, status: policyData.status })
      }

      // Connect to SSE for live metrics
      connectSSE()
    } catch (error) {
      console.error('Failed to load deploy data:', error)
    } finally {
      setLoading(false)
    }
  }

  function connectSSE() {
    if (!revision?.id) return

    const es = new EventSource(`/api/v1/metrics/stream?revision_id=${revision.id}`)
    setEventSource(es)

    es.onopen = () => setConnected(true)
    es.onerror = () => setConnected(false)

    es.addEventListener('sparkline', (event) => {
      const point = JSON.parse(event.data)
      setMetrics(prev => [...prev.slice(-59), point]) // Keep last 60 points
    })

    es.addEventListener('alert', (event) => {
      const alert = JSON.parse(event.data)
      console.warn('🚨 Alert:', alert)
      // Show toast notification
    })
  }

  // TTL countdown
  useEffect(() => {
    if (!revision?.deployedAt) return

    const updateTTL = () => {
      const deployed = new Date(revision.deployedAt).getTime()
      const ttlMs = (policy?.ttlSec || 3600) * 1000
      const remaining = Math.max(0, deployed + ttlMs - Date.now())
      setTtlRemaining(remaining)
    }

    updateTTL()
    const interval = setInterval(updateTTL, 1000)
    return () => clearInterval(interval)
  }, [revision?.deployedAt, policy?.ttlSec])

  async function handleRollback() {
    if (!confirm('Rollback to previous revision? This requires WebAuthn verification.')) return

    try {
      setRollingBack(true)
      // In production, trigger WebAuthn flow
      await policiesApi.rollback(policy.id, {
        revisionId: revision.id,
        targetRevisionId: 'previous', // Would be actual N-1 revision
        confirmKeyword: 'ROLLBACK',
        webauthnCredentialId: 'cred_1',
        assertion: {}
      })
      navigate(`/policies/${id}`)
    } catch (error) {
      alert(`Rollback failed: ${error}`)
    } finally {
      setRollingBack(false)
    }
  }

  async function promoteGlobal() {
    if (!confirm('Promote canary to global? This will activate the policy for all traffic.')) return
    try {
      await policiesApi.promoteGlobal(policy.id, revision.id)
      window.location.reload()
    } catch (error) {
      alert(`Promote failed: ${error}`)
    }
  }

  if (loading) return <div className="loading">Loading deploy cockpit...</div>
  if (!policy) return <div className="text-danger">Policy not found</div>

  const status = revision?.status || policy.status
  const isCanary = status === 'canary'
  const isActive = status === 'active'

  return (
    <div className="deploy-cockpit">
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Deploy Cockpit</h1>
          <p className="text-secondary mt-1">{policy.name} • Revision: {revision?.id?.slice(0, 12) || 'N/A'}</p>
        </div>
        <div className="flex items-center gap-4">
          <ConnectionStatus connected={connected} />
          <StatusBadge status={status} />
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* TTL Countdown */}
        <div className={`bg-secondary rounded border p-6 ${isActive && ttlRemaining < 300000 ? 'border-warning' : ''}`}>
          <h3 className="font-bold mb-4 flex items-center gap-2">⏱️ TTL Countdown</h3>
          <div className="text-4xl font-mono font-bold tabular-nums mb-2">
            {formatDuration(ttlRemaining)}
          </div>
          <div className="text-sm text-secondary">
            {isActive ? 'Auto-rollback on expiry' : 'Not deployed'}
          </div>
          {isActive && ttlRemaining < 300000 && (
            <div className="mt-3 p-3 bg-warning/10 border border-warning rounded text-warning text-sm">
              ⚠️ TTL expires in &lt; 5 minutes
            </div>
          )}
        </div>

        {/* Key Metrics */}
        <div className="bg-secondary rounded border p-6">
          <h3 className="font-bold mb-4">📊 Key Metrics</h3>
          <div className="space-y-3">
            <MetricRow label="Blocked" value={metrics[metrics.length - 1]?.blockedCount || 0} />
            <MetricRow label="NXDOMAIN" value={metrics[metrics.length - 1]?.nxdomainCount || 0} />
            <MetricRow label="HTTP Errors" value={metrics[metrics.length - 1]?.httpErrors || 0} />
            <MetricRow label="Latency P50" value={`${metrics[metrics.length - 1]?.latencyP50 || 0}ms`} />
            <MetricRow label="Latency P95" value={`${metrics[metrics.length - 1]?.latencyP95 || 0}ms`} />
            <MetricRow label="False Positives" value={metrics[metrics.length - 1]?.falsePositiveEstimate || 0} />
          </div>
        </div>

        {/* Actions */}
        <div className="bg-secondary rounded border p-6">
          <h3 className="font-bold mb-4">🎮 Actions</h3>
          <div className="space-y-3">
            {isCanary && (
              <button
                className="w-full px-4 py-3 bg-accent text-primary rounded font-medium hover:bg-accent-hover transition-colors"
                onClick={promoteGlobal}
              >
                🌍 Promote to Global
              </button>
            )}
            {(isCanary || isActive) && (
              <button
                className="w-full px-4 py-3 bg-danger text-primary rounded font-medium hover:bg-danger/80 transition-colors"
                onClick={handleRollback}
                disabled={rollingBack}
              >
                {rollingBack ? '🔄 Rolling back...' : '🔄 Rollback (WebAuthn)'}
              </button>
            )}
            <div className="pt-3 border-t border text-sm text-muted">
              <p>Rollback requires:</p>
              <ul className="list-disc list-inside mt-1 space-y-1">
                <li>WebAuthn authentication</li>
                <li>Keyword: ROLLBACK</li>
                <li>Approver/Admin role</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Sparklines */}
      <div className="bg-secondary rounded border p-6">
        <h3 className="font-bold mb-4">📈 Live Sparklines (1Hz)</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <SparklineChart
            data={metrics.map(m => m.blockedCount)}
            label="Blocked/s"
            color="var(--danger)"
          />
          <SparklineChart
            data={metrics.map(m => m.nxdomainCount)}
            label="NXDOMAIN/s"
            color="var(--warning)"
          />
          <SparklineChart
            data={metrics.map(m => m.latencyP50)}
            label="Latency P50 (ms)"
            color="var(--info)"
          />
          <SparklineChart
            data={metrics.map(m => m.latencyP95)}
            label="Latency P95 (ms)"
            color="var(--accent)"
          />
        </div>
      </div>
    </div>
  )
}

function ConnectionStatus({ connected }: { connected: boolean }) {
  return (
    <span className={`flex items-center gap-1 text-sm ${connected ? 'text-accent' : 'text-danger'}`}>
      <span className={`w-2 h-2 rounded-full ${connected ? 'bg-accent' : 'bg-danger'}`} />
      {connected ? 'LIVE' : 'DISCONNECTED'}
    </span>
  )
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    active: 'text-accent', canary: 'text-warning', plan_fige: 'text-info', draft: 'text-muted', rolled_back: 'text-danger'
  }
  return <span className={`px-2 py-1 rounded text-xs font-medium bg-current/20 ${colors[status] || ''}`}>{status.toUpperCase()}</span>
}

function MetricRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-secondary">{label}</span>
      <span className="font-mono font-medium">{value}</span>
    </div>
  )
}

function SparklineChart({ data, label, color }: { data: number[]; label: string; color: string }) {
  if (data.length < 2) return <div className="h-32 flex items-center justify-center text-muted">Waiting for data...</div>

  const max = Math.max(...data, 1)
  const points = data.map((v, i) => `${(i / (data.length - 1)) * 100}%,${100 - (v / max) * 90}%`).join(' ')

  return (
    <div className="h-32 relative">
      <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.3" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d={`M${points} L100,100 L0,100 Z`}
          fill="url(#grad)"
        />
        <polyline
          points={points}
          fill="none"
          stroke={color}
          strokeWidth="1.5"
        />
      </svg>
      <div className="absolute bottom-2 left-2 text-xs text-secondary">{label}</div>
      <div className="absolute top-2 right-2 text-xs font-mono text-secondary">{data[data.length - 1] || 0}</div>
    </div>
  )
}

function formatDuration(ms: number): string {
  if (ms <= 0) return '00:00:00'
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  const s = Math.floor((ms % 60000) / 1000)
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}