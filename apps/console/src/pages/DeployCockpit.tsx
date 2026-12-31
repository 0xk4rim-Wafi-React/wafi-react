// wafi-console - Deploy cockpit
// TTL gauge, live telemetry, guarded actions and event feed.

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { startAuthentication } from '@simplewebauthn/browser'
import { policiesApi } from '../api/client'
import { navigateWithTransition } from '../utils/viewTransition'

interface PolicyDetailData {
  id: string
  name: string
  status: string
  ttlSec: number
  currentRevisionId: string | null
  updatedAt: string
  allowlist?: Array<{ id: string; type: string; value: string; reason: string }>
}

interface MetricPoint {
  timestamp: string
  blockedCount: number
  nxdomainCount: number
  httpErrors: number
  latencyP50: number
  latencyP95: number
  falsePositiveEstimate: number
}

type Tone = 'info' | 'ok' | 'warn' | 'error'

interface FeedEvent {
  id: string
  at: number
  title: string
  detail: string
  tone: Tone
}

const STATUS_LABELS: Record<string, string> = {
  draft: 'DRAFT',
  plan_fige: 'PLAN FIGÉ',
  canary: 'CANARY',
  active: 'ACTIVE',
  rolled_back: 'ROLLED BACK'
}

const STATUS_COLORS: Record<string, string> = {
  draft: 'var(--fg-muted)',
  plan_fige: 'var(--info)',
  canary: 'var(--warning)',
  active: 'var(--accent)',
  rolled_back: 'var(--danger)'
}

const STAGES = [
  { key: 'draft', label: 'Draft' },
  { key: 'plan_fige', label: 'Plan figé' },
  { key: 'canary', label: 'Canary' },
  { key: 'active', label: 'Active' }
]

function formatDuration(ms: number): string {
  if (ms <= 0) return '00:00:00'
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return [h, m, s].map(value => value.toString().padStart(2, '0')).join(':')
}

function formatTime(at: number): string {
  return new Date(at).toISOString().slice(11, 19)
}

function Sparkline({ data, label, unit, color }: { data: number[]; label: string; unit: string; color: string }) {
  const gradientId = useId().replace(/[^a-zA-Z0-9]/g, '')
  const latest = data[data.length - 1] ?? 0
  const max = Math.max(1, ...data)
  const points = data.length > 1
    ? data.map((value, index) => `${(index / (data.length - 1)) * 100},${100 - (value / max) * 92}`).join(' ')
    : ''

  return (
    <div className="mini-chart">
      <div className="mini-chart-head">
        <span>{label}</span>
        <strong style={{ color }}>{latest}{unit}</strong>
      </div>
      {points ? (
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="mini-chart-svg" aria-hidden="true">
          <defs>
            <linearGradient id={`grad-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.35" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon points={`0,100 ${points} 100,100`} fill={`url(#grad-${gradientId})`} />
          <polyline
            points={points}
            fill="none"
            stroke={color}
            strokeWidth="1.6"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <div className="mini-chart-empty" aria-hidden="true">
          <span />
          <p>Awaiting edge telemetry</p>
        </div>
      )}
    </div>
  )
}

export function DeployCockpit() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const reduce = useReducedMotion()

  const [policy, setPolicy] = useState<PolicyDetailData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [connected, setConnected] = useState(false)
  const [metrics, setMetrics] = useState<MetricPoint[]>([])
  const [events, setEvents] = useState<FeedEvent[]>([])
  const [acting, setActing] = useState<'canary' | 'promote' | null>(null)
  const [revisions, setRevisions] = useState<Array<{ id: string; status: string; createdAt: string }>>([])
  const [rollbackOpen, setRollbackOpen] = useState(false)
  const [rollbackKeyword, setRollbackKeyword] = useState('')
  const [rollbackTarget, setRollbackTarget] = useState<string | null>(null)
  const [rollbackBusy, setRollbackBusy] = useState(false)
  const [rollbackError, setRollbackError] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const eventId = useRef(0)

  const pushEvent = useCallback((title: string, detail: string, tone: Tone = 'info') => {
    eventId.current += 1
    const event: FeedEvent = {
      id: `evt-${eventId.current}`,
      at: Date.now(),
      title,
      detail,
      tone
    }
    setEvents(previous => [event, ...previous].slice(0, 24))
  }, [])

  const loadPolicy = useCallback(async () => {
    if (!id) return
    try {
      const data = await policiesApi.get(id)
      setPolicy(data)
      setError(null)

      const token = localStorage.getItem('wafi_token')
      const revisionsResponse = await fetch(`/api/v1/policies/${id}/revisions`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      })
      if (revisionsResponse.ok) setRevisions(await revisionsResponse.json())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load policy')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadPolicy()
  }, [loadPolicy])

  useEffect(() => {
    if (policy) pushEvent('Policy snapshot loaded', `${policy.name} · ${policy.status}`, 'info')
  }, [policy?.id, pushEvent])

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const revisionId = policy?.currentRevisionId ?? null

  useEffect(() => {
    if (!revisionId) {
      setConnected(false)
      return
    }

    const token = localStorage.getItem('wafi_token')
    const controller = new AbortController()
    let buffer = ''
    let closed = false

    const handleFrame = (frame: string) => {
      const event = /^event: (.+)$/m.exec(frame)?.[1]
      const data = frame
        .split('\n')
        .filter(line => line.startsWith('data:'))
        .map(line => line.slice(5).trim())
        .join('\n')
      if (!event || !data) return

      try {
        const payload = JSON.parse(data)
        if (event === 'sparkline') {
          setMetrics(previous => [...previous.slice(-59), payload as MetricPoint])
        }
        if (event === 'alert') {
          pushEvent(
            `Alert · ${String(payload.type ?? 'signal').toUpperCase()}`,
            `${payload.source ?? 'edge'} → ${payload.target ?? 'unknown'}`,
            payload.severity === 'critical' ? 'error' : 'warn'
          )
        }
      } catch {
        // Ignore malformed frames.
      }
    }

    const connect = async () => {
      try {
        const response = await fetch(
          `/api/v1/metrics/stream?revision_id=${encodeURIComponent(revisionId)}`,
          {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            signal: controller.signal
          }
        )
        if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`)
        setConnected(true)
        pushEvent('Telemetry stream connected', `revision ${revisionId.slice(0, 12)}`, 'ok')

        const reader = response.body.getReader()
        const decoder = new TextDecoder()

        while (true) {
          const { value, done } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          let boundary = buffer.indexOf('\n\n')
          while (boundary >= 0) {
            const frame = buffer.slice(0, boundary)
            buffer = buffer.slice(boundary + 2)
            handleFrame(frame)
            boundary = buffer.indexOf('\n\n')
          }
        }
      } catch {
        if (!controller.signal.aborted && !closed) {
          setConnected(false)
          pushEvent('Telemetry stream lost', 'Edge agent not reporting', 'warn')
        }
      }
    }

    connect()

    return () => {
      closed = true
      controller.abort()
      setConnected(false)
    }
  }, [revisionId, pushEvent])

  const latest = metrics[metrics.length - 1]

  const deployed = policy ? ['canary', 'active', 'rolled_back'].includes(policy.status) : false
  const ttlTotal = (policy?.ttlSec ?? 3600) * 1000
  const deployedAt = deployed && policy ? new Date(policy.updatedAt).getTime() : 0
  const remaining = deployed ? Math.max(0, deployedAt + ttlTotal - now) : 0
  const ratio = deployed && ttlTotal > 0 ? Math.min(1, remaining / ttlTotal) : 0
  const circumference = 2 * Math.PI * 54
  const gaugeOffset = circumference * (1 - ratio)

  const allowlist = policy?.allowlist ?? []
  const allowlistPatterns = useMemo(() => [
    /auth|login|sso|identity/i,
    /ntp|time/i,
    /monitor|metric|prometheus|grafana|datadog|alert/i,
    /payment|billing|stripe|paypal|adyen/i
  ], [])
  const allowlistOk = allowlistPatterns.every(pattern =>
    allowlist.some(entry => entry.type === 'domain' && pattern.test(entry.value))
  )

  const checks: Array<{ label: string; detail: string; state: 'ok' | 'warn' | 'pending' }> = policy
    ? [
        {
          label: 'Signed manifest',
          detail: policy.currentRevisionId ? 'Ed25519 JWS issued' : 'Finalize required',
          state: policy.currentRevisionId ? 'ok' : 'pending'
        },
        {
          label: 'Survival allowlist',
          detail: allowlistOk ? `${allowlist.length} entries · 4 critical types` : 'Missing critical entries',
          state: allowlistOk ? 'ok' : 'warn'
        },
        {
          label: 'TTL bounds',
          detail: `${policy.ttlSec}s · 300 to 86400`,
          state: policy.ttlSec >= 300 && policy.ttlSec <= 86400 ? 'ok' : 'warn'
        },
        {
          label: 'Approver flow',
          detail: policy.status === 'draft' ? 'Awaiting finalize' : 'Approver revision present',
          state: policy.status === 'draft' ? 'pending' : 'ok'
        },
        {
          label: 'Live telemetry',
          detail: connected ? 'SSE connected' : 'No edge stream',
          state: connected ? 'ok' : 'pending'
        }
      ]
    : []

  async function runAction(kind: 'canary' | 'promote') {
    if (!policy?.currentRevisionId) return
    setActing(kind)
    setError(null)
    try {
      if (kind === 'canary') {
        await policiesApi.deployCanary(policy.id, policy.currentRevisionId)
        pushEvent('Canary deployment accepted', policy.name, 'ok')
      } else {
        await policiesApi.promoteGlobal(policy.id, policy.currentRevisionId)
        pushEvent('Global promotion accepted', policy.name, 'ok')
      }
      await loadPolicy()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Action failed'
      setError(message)
      pushEvent('Action failed', message, 'error')
    } finally {
      setActing(null)
    }
  }

  function openRollback() {
    if (!policy?.currentRevisionId) return
    const index = revisions.findIndex(revision => revision.id === policy.currentRevisionId)
    const target = revisions[index + 1]?.id ?? revisions.find(revision => revision.id !== policy.currentRevisionId)?.id ?? null
    if (!target) {
      setError('No previous revision available')
      return
    }
    setRollbackTarget(target)
    setRollbackKeyword('')
    setRollbackError(null)
    setRollbackOpen(true)
  }

  async function performRollback() {
    if (!policy?.currentRevisionId || !rollbackTarget) return
    if (rollbackKeyword.trim() !== 'ROLLBACK') {
      setRollbackError('Type ROLLBACK to confirm')
      return
    }

    setRollbackBusy(true)
    setRollbackError(null)
    const token = localStorage.getItem('wafi_token')
    const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}

    try {
      const optionsResponse = await fetch('/api/v1/auth/webauthn/authenticate/options', { method: 'POST', headers })
      const options = await optionsResponse.json().catch(() => ({}))
      if (!optionsResponse.ok) throw new Error(options.error || `WebAuthn options failed: ${optionsResponse.status}`)

      const assertion = await startAuthentication({ optionsJSON: options })
      const verifyResponse = await fetch('/api/v1/auth/webauthn/authenticate/verify', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ response: assertion })
      })
      const verified = await verifyResponse.json().catch(() => ({}))
      if (!verifyResponse.ok) throw new Error(verified.error || `WebAuthn verification failed: ${verifyResponse.status}`)

      const rollbackResponse = await fetch(`/api/v1/policies/${policy.id}/rollback`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          revisionId: policy.currentRevisionId,
          targetRevisionId: rollbackTarget,
          confirmKeyword: 'ROLLBACK',
          webauthnCredentialId: assertion.id,
          webauthnToken: verified.token
        })
      })
      const result = await rollbackResponse.json().catch(() => ({}))
      if (!rollbackResponse.ok) throw new Error(result.error || `Rollback failed: ${rollbackResponse.status}`)

      pushEvent('Rollback completed', `Restored ${rollbackTarget.slice(0, 12)}`, 'ok')
      setRollbackOpen(false)
      setRollbackKeyword('')
      await loadPolicy()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Rollback failed'
      setRollbackError(message)
      pushEvent('Rollback failed', message, 'error')
    } finally {
      setRollbackBusy(false)
    }
  }

  if (loading) return <div className="loading">Loading cockpit...</div>

  if (!policy) {
    return (
      <div className="cockpit-empty panel">
        <p>Policy not found.</p>
        <Link to="/policies" className="text-accent text-sm">← Back to policies</Link>
      </div>
    )
  }

  const statusColor = STATUS_COLORS[policy.status] ?? 'var(--fg-muted)'
  const stageIndex = STAGES.findIndex(stage => stage.key === policy.status)

  return (
    <div className="cockpit">
      <header className="page-hero">
        <div>
          <Link
            to="/policies"
            className="text-secondary hover:text-primary text-sm mb-2 inline-block"
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              navigateWithTransition(navigate, '/policies')
            }}
          >
            ← Back to policies
          </Link>
          <p className="eyebrow">Deployment</p>
          <h1 className="page-title">Deploy Cockpit</h1>
          <p className="page-sub">
            {policy.name} · revision {policy.currentRevisionId?.slice(0, 12) ?? 'none'} · TTL {policy.ttlSec}s
          </p>
        </div>
        <div className="hero-chips">
          <span className={connected ? 'chip accent' : 'chip'}>
            <span className={connected ? 'dot' : 'dot dot-danger'} />
            {connected ? 'Telemetry live' : 'No stream'}
          </span>
          <span className="chip" style={{ color: statusColor, borderColor: statusColor }}>
            {STATUS_LABELS[policy.status] ?? policy.status}
          </span>
        </div>
      </header>

      <div className="cockpit-top">
        <section className="panel cockpit-gauge" style={{ '--gauge': statusColor } as CSSProperties}>
          <div className="panel-head">
            <h2 className="panel-title">TTL window</h2>
            <span className="panel-kicker">Signed manifest</span>
          </div>
          <div className="gauge-body">
            <div className="gauge-wrap">
              <svg viewBox="0 0 140 140" className="gauge-svg" aria-hidden="true">
                <circle cx="70" cy="70" r="54" className="gauge-track" />
                <motion.circle
                  cx="70"
                  cy="70"
                  r="54"
                  className="gauge-value"
                  strokeDasharray={circumference}
                  initial={false}
                  animate={{ strokeDashoffset: gaugeOffset }}
                  transition={{ duration: reduce ? 0 : 0.8, ease: [0.22, 1, 0.36, 1] }}
                />
                <circle cx="70" cy="70" r="44" className="gauge-inner" />
              </svg>
              <div className="gauge-readout">
                <strong>{deployed ? formatDuration(remaining) : '--'}</strong>
                <span>{deployed ? 'remaining' : 'not deployed'}</span>
              </div>
            </div>
            <div className="gauge-meta">
              <div>
                <span>Status</span>
                <strong style={{ color: statusColor }}>{STATUS_LABELS[policy.status] ?? policy.status}</strong>
              </div>
              <div>
                <span>Window</span>
                <strong>{Math.round(ttlTotal / 60000)} min</strong>
              </div>
              <div>
                <span>Revision</span>
                <strong className="mono">{policy.currentRevisionId?.slice(0, 8) ?? 'none'}</strong>
              </div>
            </div>
          </div>
        </section>

        <section className="panel cockpit-metrics">
          <div className="panel-head">
            <h2 className="panel-title">Live metrics</h2>
            <span className="panel-kicker">1 Hz telemetry</span>
          </div>
          <div className="panel-body">
            <div className="metric-grid">
              <MetricTile label="Blocked" value={latest?.blockedCount ?? 0} unit="/s" />
              <MetricTile label="NXDOMAIN" value={latest?.nxdomainCount ?? 0} unit="/s" />
              <MetricTile label="HTTP errors" value={latest?.httpErrors ?? 0} unit="" />
              <MetricTile label="Latency P50" value={latest?.latencyP50 ?? 0} unit="ms" />
              <MetricTile label="Latency P95" value={latest?.latencyP95 ?? 0} unit="ms" />
              <MetricTile label="False positives" value={latest?.falsePositiveEstimate ?? 0} unit="" />
            </div>
            <div className="chart-grid">
              <Sparkline
                data={metrics.map(point => point.blockedCount)}
                label="Blocked per second"
                unit="/s"
                color="var(--danger)"
              />
              <Sparkline
                data={metrics.map(point => point.nxdomainCount)}
                label="NXDOMAIN per second"
                unit="/s"
                color="var(--accent)"
              />
            </div>
          </div>
        </section>

        <section className="panel cockpit-actions">
          <div className="panel-head">
            <h2 className="panel-title">Actions</h2>
            <span className="panel-kicker">Approver gated</span>
          </div>
          <div className="panel-body actions-body">
            {error && <p className="action-error">{error}</p>}

            {policy.status === 'draft' && (
              <p className="action-note">
                Finalize this policy from the Policies page before any deployment.
              </p>
            )}

            {policy.status === 'plan_fige' && (
              <button
                className="action-button primary"
                disabled={acting !== null}
                onClick={() => runAction('canary')}
              >
                {acting === 'canary' ? 'Deploying...' : 'Deploy canary'}
              </button>
            )}

            {policy.status === 'canary' && (
              <button
                className="action-button primary"
                disabled={acting !== null}
                onClick={() => runAction('promote')}
              >
                {acting === 'promote' ? 'Promoting...' : 'Promote to global'}
              </button>
            )}

            <button
              className="action-button danger"
              disabled={!policy.currentRevisionId || rollbackBusy}
              onClick={openRollback}
            >
              Rollback (WebAuthn)
            </button>

            <div className="action-guards">
              <p>Rollback requires:</p>
              <ul>
                <li>WebAuthn hardware assertion</li>
                <li>Keyword ROLLBACK</li>
                <li>Approver or admin role</li>
              </ul>
              <span className="guard-note">Register a security key in Settings first.</span>
            </div>

            <Link to={`/policies/${policy.id}`} className="action-link">Open policy →</Link>
          </div>
        </section>
      </div>

      <div className="cockpit-bottom">
        <section className="panel cockpit-feed">
          <div className="panel-head">
            <h2 className="panel-title">Event feed</h2>
            <span className={connected ? 'panel-kicker live' : 'panel-kicker'}>
              {connected ? 'Streaming' : 'Idle'}
            </span>
          </div>
          <div className="panel-body feed-body">
            {events.length === 0 ? (
              <div className="feed-empty">
                <span className="dot" />
                <p>Waiting for edge telemetry and cockpit events.</p>
              </div>
            ) : (
              <ul className="feed-list">
                {events.map(event => (
                  <li key={event.id} className={`feed-item tone-${event.tone}`}>
                    <span className="feed-time mono">{formatTime(event.at)}</span>
                    <span className="feed-dot" />
                    <div className="feed-copy">
                      <p>{event.title}</p>
                      <span>{event.detail}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <div className="cockpit-side">
          <section className="panel">
            <div className="panel-head">
              <h2 className="panel-title">Readiness</h2>
              <span className="panel-kicker">Pre-deploy checks</span>
            </div>
            <div className="panel-body checks-body">
              {checks.map(check => (
                <div key={check.label} className={`check-row state-${check.state}`}>
                  <span className="check-mark" aria-hidden="true">
                    {check.state === 'ok' ? '✓' : check.state === 'warn' ? '!' : '·'}
                  </span>
                  <div>
                    <p>{check.label}</p>
                    <span>{check.detail}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2 className="panel-title">Pipeline</h2>
              <span className="panel-kicker">Revision state</span>
            </div>
            <div className="panel-body">
              <div className="cockpit-pipeline">
                {STAGES.map((stage, index) => {
                  const state = index < stageIndex ? 'done' : index === stageIndex ? 'current' : 'next'
                  return (
                    <div key={stage.key} className={`cockpit-stage state-${state}`}>
                      <span className="stage-node" />
                      <span className="stage-label">{stage.label}</span>
                    </div>
                  )
                })}
              </div>
              {policy.status === 'rolled_back' && (
                <p className="action-note mt-3">Revision rolled back. Create a new revision to redeploy.</p>
              )}
            </div>
          </section>
        </div>
      </div>

      <div className={`modal ${rollbackOpen ? '' : 'hidden'}`}>
        <div className="modal-overlay" onClick={() => { if (!rollbackBusy) setRollbackOpen(false) }}>
          <div className="modal-content bg-secondary rounded border p-6 w-full max-w-md" onClick={event => event.stopPropagation()}>
            <h2 className="text-xl font-bold mb-2">Rollback</h2>
            <p className="text-sm text-secondary mb-4">
              Type ROLLBACK and confirm with your security key. Target revision: {rollbackTarget?.slice(0, 12) ?? 'none'}.
            </p>
            <label className="login-field mb-3">
              <span>Confirmation keyword</span>
              <input
                value={rollbackKeyword}
                onChange={event => setRollbackKeyword(event.target.value)}
                placeholder="ROLLBACK"
                autoFocus
              />
            </label>
            {rollbackError && <p className="login-error mb-3">{rollbackError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="px-4 py-2 text-secondary hover:text-primary" onClick={() => setRollbackOpen(false)} disabled={rollbackBusy}>
                Cancel
              </button>
              <button type="button" className="action-button danger" onClick={performRollback} disabled={rollbackBusy}>
                {rollbackBusy ? 'Verifying...' : 'Verify and rollback'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function MetricTile({ label, value, unit }: { label: string; value: number; unit: string }) {
  return (
    <div className="metric-tile">
      <span>{label}</span>
      <strong>
        {value}
        {unit && <em>{unit}</em>}
      </strong>
    </div>
  )
}
