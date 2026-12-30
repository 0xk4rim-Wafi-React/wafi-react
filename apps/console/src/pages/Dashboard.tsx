// wafi-console - Dashboard page

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { policiesApi, healthApi } from '../api/client'

interface PolicySummary {
  id: string
  name: string
  status: string
  ttlSec: number
  currentRevisionId: string | null
}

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

  return (
    <div className="dashboard">
      <header className="mb-6">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-secondary mt-1">Wafi-React Control Plane Overview</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total Policies" value={policies.length} icon="📋" />
        <StatCard label="Active" value={activeCount} icon="🟢" accent="accent" />
        <StatCard label="Canary" value={canaryCount} icon="🐤" accent="warning" />
        <StatCard label="Draft" value={draftCount} icon="📝" accent="info" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-secondary rounded border p-4">
          <h2 className="font-bold mb-4 flex items-center gap-2">📋 Policies</h2>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {policies.length === 0 ? (
              <p className="text-muted text-center py-8">No policies yet. <Link to="/policies" className="text-accent">Create one</Link></p>
            ) : (
              policies.map(policy => (
                <PolicyRow key={policy.id} policy={policy} />
              ))
            )}
          </div>
          <Link to="/policies" className="text-sm text-accent mt-3 inline-block">View all →</Link>
        </section>

        <section className="bg-secondary rounded border p-4">
          <h2 className="font-bold mb-4 flex items-center gap-2">🏥 System Health</h2>
          <div className="space-y-3">
            <HealthRow label="API Status" value={health?.status || 'unknown'} status={health?.status === 'ok' ? 'ok' : 'error'} />
            <HealthRow label="Timestamp" value={health?.timestamp ? new Date(health.timestamp).toLocaleString() : 'N/A'} />
            <HealthRow label="Version" value={health?.version || '0.0.0'} />
          </div>
        </section>
      </div>
    </div>
  )
}

function StatCard({ label, value, icon, accent }: { label: string; value: number; icon: string; accent?: string }) {
  return (
    <div className="bg-secondary rounded border p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted">{label}</p>
          <p className="text-3xl font-bold text-primary">{icon} {value}</p>
        </div>
      </div>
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
    <Link to={`/policies/${policy.id}`} className="flex items-center justify-between p-3 bg-tertiary rounded hover:bg-secondary transition-colors">
      <div>
        <p className="font-medium">{policy.name}</p>
        <p className="text-xs text-muted">{policy.id.slice(0, 8)}... • TTL: {policy.ttlSec}s</p>
      </div>
      <span className={`text-sm font-medium ${statusColors[policy.status] || ''}`}>
        {policy.status.replace('_', ' ').toUpperCase()}
      </span>
    </Link>
  )
}

function HealthRow({ label, value, status }: { label: string; value: string; status?: 'ok' | 'error' }) {
  return (
    <div className="flex items-center justify-between p-2 bg-tertiary rounded">
      <span className="text-sm text-secondary">{label}</span>
      <span className={`font-mono text-sm ${status === 'ok' ? 'text-accent' : status === 'error' ? 'text-danger' : ''}`}>
        {value}
      </span>
    </div>
  )
}