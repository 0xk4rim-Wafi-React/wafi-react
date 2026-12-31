// wafi-console - Dashboard page

import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { animate, useReducedMotion } from 'motion/react'
import { Link } from 'react-router-dom'
import { policiesApi, healthApi } from '../api/client'
import { ThreatSurface } from '../components/ThreatSurface'
import { TiltCard } from '../components/TiltCard'

interface PolicySummary {
  id: string
  name: string
  status: string
  ttlSec: number
  currentRevisionId: string | null
}

type Accent = 'accent' | 'warning' | 'info' | 'danger'

export function Dashboard() {
  const [policies, setPolicies] = useState<PolicySummary[]>([])
  const [loading, setLoading] = useState(true)
  const [health, setHealth] = useState<any>(null)

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    try {
      const [policiesData, healthData] = await Promise.all([
        policiesApi.list(),
        healthApi.check()
      ])
      setPolicies(policiesData)
      setHealth(healthData)
    } catch (error) {
      console.error('Failed to load dashboard:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) return <div className="loading">Loading dashboard...</div>

  const activeCount = policies.filter(p => p.status === 'active').length
  const canaryCount = policies.filter(p => p.status === 'canary').length
  const draftCount = policies.filter(p => p.status === 'draft').length
  const planCount = policies.filter(p => p.status === 'plan_fige').length
  const apiOk = health?.status === 'ok'

  return (
    <div className="dashboard">
      <header className="page-hero">
        <div>
          <p className="eyebrow">Overview</p>
          <h1 className="page-title">Command Center</h1>
          <p className="page-sub">
            Iron Dome DNS firewall. {policies.length} {policies.length === 1 ? 'policy' : 'policies'} under
            management, signed manifest pipeline, survival allowlist enforced at the edge.
          </p>
        </div>
        <div className="hero-chips">
          <span className={apiOk ? 'chip accent' : 'chip'}>
            <span className={apiOk ? 'dot' : 'dot dot-danger'} />
            API {health?.status ?? 'unknown'}
          </span>
          <span className="chip">TTL 1h default</span>
          <span className="chip">RBAC 4 roles</span>
        </div>
      </header>

      <section className="hero-stage">
        <div className="hero-stage-copy">
          <p className="eyebrow">Live perimeter</p>
          <h2 className="stage-title">Threat surface</h2>
          <p className="stage-sub">
            Continuous DNS enforcement across every perimeter. Signed manifests, survival
            allowlist, instant rollback. The dome reacts to your pointer.
          </p>
          <div className="stage-metrics">
            <div className="stage-metric">
              <span>Policies</span>
              <strong>{policies.length}</strong>
            </div>
            <div className="stage-metric">
              <span>Active</span>
              <strong>{activeCount}</strong>
            </div>
            <div className="stage-metric">
              <span>Canary</span>
              <strong>{canaryCount}</strong>
            </div>
            <div className="stage-metric">
              <span>Signing</span>
              <strong className="stage-word">Ed25519</strong>
            </div>
          </div>
        </div>
        <div className="stage-visual">
          <ThreatSurface />
        </div>
      </section>

      <div className="stat-grid">
        <StatCard label="Total policies" value={policies.length} icon="◈" hint="Managed perimeters" bars={[38, 52, 44, 66, 58, 72, 61]} />
        <StatCard label="Active" value={activeCount} icon="◉" hint="Enforced globally" accent="accent" bars={[22, 30, 28, 46, 52, 60, 66]} />
        <StatCard label="Canary" value={canaryCount} icon="◭" hint="Partial rollout" accent="warning" bars={[14, 22, 18, 26, 24, 30, 28]} />
        <StatCard label="Draft" value={draftCount} icon="✦" hint="Awaiting approval" accent="info" bars={[10, 16, 14, 20, 18, 24, 22]} />
      </div>

      <div className="pipeline">
        <PipelineStep label="Draft" count={draftCount} live={draftCount > 0} />
        <PipelineStep label="Plan figé" count={planCount} live={planCount > 0} />
        <PipelineStep label="Canary" count={canaryCount} live={canaryCount > 0} />
        <PipelineStep label="Active" count={activeCount} live={activeCount > 0} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="panel">
          <div className="panel-head">
            <h2 className="panel-title">Policies</h2>
            <span className="panel-kicker">Latest state</span>
          </div>
          <div className="panel-body">
            <div className="space-y-2 max-h-96 overflow-y-auto scrollbar-thin">
              {policies.length === 0 ? (
                <div className="empty-state">
                  <p>No policies yet.</p>
                  <Link to="/policies" className="text-accent text-sm">Create one →</Link>
                </div>
              ) : (
                policies.map(policy => <PolicyRow key={policy.id} policy={policy} />)
              )}
            </div>
            <Link to="/policies" className="text-sm text-accent mt-3 inline-block">View all →</Link>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2 className="panel-title">System health</h2>
            <span className="panel-kicker">Runtime</span>
          </div>
          <div className="panel-body space-y-2">
            <HealthRow label="API status" value={health?.status || 'unknown'} status={apiOk ? 'ok' : 'error'} />
            <HealthRow label="Signing" value="Ed25519 · JWKS" />
            <HealthRow label="Timestamp" value={health?.timestamp ? new Date(health.timestamp).toLocaleString() : 'N/A'} />
            <HealthRow label="Console" value="v2027 · WebGL2" />
          </div>
        </section>
      </div>
    </div>
  )
}

function StatCard({
  label,
  value,
  icon,
  hint,
  accent,
  bars
}: {
  label: string
  value: number
  icon: string
  hint: string
  accent?: Accent
  bars: number[]
}) {
  const reduce = useReducedMotion()
  const [display, setDisplay] = useState(value)

  useEffect(() => {
    if (reduce) {
      setDisplay(value)
      return
    }
    const controls = animate(0, value, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: latest => setDisplay(Math.round(latest))
    })
    return () => controls.stop()
  }, [value, reduce])

  return (
    <TiltCard
      className="stat-card"
      style={accent ? ({ '--stat-accent': `var(--${accent})` } as CSSProperties) : undefined}
    >
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        <span className="stat-icon" aria-hidden="true">{icon}</span>
      </div>
      <p className="stat-value">{display}</p>
      <div className="stat-bars" aria-hidden="true">
        {bars.map((height, index) => (
          <span key={index} style={{ height: `${height}%` }} />
        ))}
      </div>
      <span className="stat-hint">{hint}</span>
    </TiltCard>
  )
}

function PipelineStep({ label, count, live }: { label: string; count: number; live: boolean }) {
  return (
    <div className={`pipeline-step${live ? ' is-live' : ''}`}>
      <span className="pipeline-node" />
      <span className="pipeline-label">{label}</span>
      <span className="pipeline-count">{count}</span>
    </div>
  )
}

function PolicyRow({ policy }: { policy: PolicySummary }) {
  const statusColors: Record<string, string> = {
    active: 'text-accent',
    canary: 'text-warning',
    plan_fige: 'text-info',
    draft: 'text-muted',
    rolled_back: 'text-danger'
  }

  return (
    <Link to={`/policies/${policy.id}`} className="policy-row">
      <div className="min-w-0">
        <p className="font-medium truncate">{policy.name}</p>
        <p className="text-xs text-muted font-mono">
          {policy.id.slice(0, 8)} · TTL {policy.ttlSec}s
        </p>
      </div>
      <span className={`text-xs font-mono ${statusColors[policy.status] || ''}`}>
        {policy.status.replace('_', ' ').toUpperCase()}
      </span>
    </Link>
  )
}

function HealthRow({ label, value, status }: { label: string; value: string; status?: 'ok' | 'error' }) {
  return (
    <div className="health-row">
      <span className="text-secondary">{label}</span>
      <span className={`mono ${status === 'ok' ? 'text-accent' : status === 'error' ? 'text-danger' : 'text-primary'}`}>
        {value}
      </span>
    </div>
  )
}
