// wafi-console - Policy detail page

import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { policiesApi } from '../api/client'
import { PolicyForm, type PolicyFormValue } from '../components/PolicyForm'

interface Policy {
  id: string
  name: string
  status: string
  ttlSec: number
  currentRevisionId: string | null
  scopes: any[]
  rules: any[]
  allowlist: any[]
  createdAt: string
  updatedAt: string
}

export function PolicyDetail() {
  const { id } = useParams<{ id: string }>()
  const [policy, setPolicy] = useState<Policy | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'scopes' | 'rules' | 'allowlist' | 'revisions'>('scopes')
  const [editOpen, setEditOpen] = useState(false)
  const [finalizing, setFinalizing] = useState(false)

  useEffect(() => {
    if (id) loadPolicy()
  }, [id])

  async function loadPolicy() {
    try {
      const data = await policiesApi.get(id!)
      setPolicy(data)
    } catch (error) {
      console.error('Failed to load policy:', error)
    } finally {
      setLoading(false)
    }
  }

  async function handleEdit(value: PolicyFormValue) {
    try {
      await policiesApi.update(policy!.id, value)
      setEditOpen(false)
      await loadPolicy()
    } catch (error) {
      throw new Error(error instanceof Error ? error.message : 'Update failed')
    }
  }

  async function handleFinalize() {
    setFinalizing(true)
    try {
      await policiesApi.finalize(policy!.id)
      await loadPolicy()
    } catch (error) {
      alert(`Finalize failed: ${error}`)
    } finally {
      setFinalizing(false)
    }
  }

  if (loading) return <div className="loading">Loading policy...</div>
  if (!policy) return <div className="text-danger">Policy not found</div>

  const tabs = [
    { id: 'scopes', label: `Scopes (${policy.scopes?.length || 0})` },
    { id: 'rules', label: `Rules (${policy.rules?.length || 0})` },
    { id: 'allowlist', label: `Allowlist (${policy.allowlist?.length || 0})` },
    { id: 'revisions', label: 'Revisions' }
  ]

  return (
    <div className="policy-detail">
      <header className="page-hero">
        <div>
          <Link to="/policies" className="text-secondary hover:text-primary text-sm mb-2 inline-block">← Back to Policies</Link>
          <p className="eyebrow">Policy</p>
          <h1 className="page-title" style={{ viewTransitionName: `policy-${policy.id}` }}>{policy.name}</h1>
          <div className="flex items-center gap-4 mt-2 text-sm text-secondary">
            <StatusBadge status={policy.status} />
            <span>TTL: {policy.ttlSec}s</span>
            <span>ID: {policy.id.slice(0, 12)}...</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {policy.status === 'draft' && (
            <>
              <button className="px-4 py-2 border border rounded text-sm hover:bg-tertiary transition-colors" onClick={() => setEditOpen(true)}>
                Edit
              </button>
              <button className="px-4 py-2 bg-info text-primary rounded font-medium" onClick={handleFinalize} disabled={finalizing}>
                {finalizing ? 'Finalizing...' : 'Finalize'}
              </button>
            </>
          )}
          <Link to={`/policies/${policy.id}/deploy`} className="px-4 py-2 bg-accent text-primary rounded font-medium hover:bg-accent-hover transition-colors">
            Deploy
          </Link>
        </div>
      </header>

      <div className="border-b border mb-4">
        <nav className="flex gap-1" role="tablist">
          {tabs.map(tab => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`px-4 py-2 text-sm font-medium rounded-t transition-colors ${
                activeTab === tab.id
                  ? 'bg-tertiary text-accent border-b-2 border-accent'
                  : 'text-secondary hover:text-primary hover:bg-tertiary'
              }`}
              onClick={() => setActiveTab(tab.id as any)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="bg-secondary rounded border p-4" role="tabpanel">
        {activeTab === 'scopes' && <ScopesPanel scopes={policy.scopes} />}
        {activeTab === 'rules' && <RulesPanel rules={policy.rules} />}
        {activeTab === 'allowlist' && <AllowlistPanel allowlist={policy.allowlist} />}
        {activeTab === 'revisions' && <RevisionsPanel policyId={policy.id} />}
      </div>
      <div className={`modal ${editOpen ? '' : 'hidden'}`}>
        <div className="modal-overlay" onClick={() => setEditOpen(false)}>
          <div className="modal-content policy-modal bg-secondary rounded border p-6" onClick={event => event.stopPropagation()}>
            <h2 className="text-xl font-bold mb-4">Edit Policy</h2>
            <PolicyForm
              initial={{
                name: policy.name,
                ttlSec: policy.ttlSec,
                scopes: policy.scopes,
                rules: policy.rules,
                allowlist: policy.allowlist
              }}
              submitLabel="Save changes"
              onSubmit={handleEdit}
              onCancel={() => setEditOpen(false)}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    active: 'bg-accent/20 text-accent',
    canary: 'bg-warning/20 text-warning',
    plan_fige: 'bg-info/20 text-info',
    draft: 'bg-muted/20 text-muted',
    rolled_back: 'bg-danger/20 text-danger'
  }
  const labels: Record<string, string> = {
    active: 'ACTIVE', canary: 'CANARY', plan_fige: 'PLAN_FIGE', draft: 'DRAFT', rolled_back: 'ROLLED BACK'
  }
  return <span className={`px-2 py-1 rounded text-xs font-medium ${colors[status] || ''}`}>{labels[status] || status}</span>
}

function ScopesPanel({ scopes }: { scopes: any[] }) {
  if (!scopes?.length) return <p className="text-muted text-center py-8">No scopes defined</p>

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="text-left text-sm text-muted border-b border">
            <th className="p-3">Name</th>
            <th className="p-3">Type</th>
            <th className="p-3">Targets</th>
          </tr>
        </thead>
        <tbody>
          {scopes.map(scope => (
            <tr key={scope.id} className="border-b border hover:bg-tertiary">
              <td className="p-3 font-medium">{scope.name}</td>
              <td className="p-3 text-sm">
                <span className="px-2 py-0.5 bg-tertiary rounded text-xs">{scope.type}</span>
              </td>
              <td className="p-3 text-sm font-mono text-secondary">
                {scope.targets.join(', ')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function RulesPanel({ rules }: { rules: any[] }) {
  if (!rules?.length) return <p className="text-muted text-center py-8">No rules defined</p>

  const actionColors: Record<string, string> = {
    nxdomain: 'text-accent',
    drop: 'text-danger',
    challenge: 'text-warning',
    lockdown: 'text-danger'
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="text-left text-sm text-muted border-b border">
            <th className="p-3">Type</th>
            <th className="p-3">Value</th>
            <th className="p-3">Action</th>
            <th className="p-3">Severity</th>
          </tr>
        </thead>
        <tbody>
          {rules.map(rule => (
            <tr key={rule.id} className="border-b border hover:bg-tertiary">
              <td className="p-3 text-sm">
                <span className="px-2 py-0.5 bg-tertiary rounded text-xs">{rule.type}</span>
              </td>
              <td className="p-3 text-sm font-mono text-secondary max-w-xs truncate">{rule.value}</td>
              <td className="p-3">
                <span className={`px-2 py-0.5 rounded text-xs font-medium ${actionColors[rule.action] || ''} bg-current/20`}>
                  {rule.action.toUpperCase()}
                </span>
              </td>
              <td className="p-3 text-sm text-capitalize">{rule.severity}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function AllowlistPanel({ allowlist }: { allowlist: any[] }) {
  if (!allowlist?.length) return <p className="text-muted text-center py-8">No allowlist entries</p>

  const typeColors: Record<string, string> = {
    domain: 'text-info',
    cidr: 'text-warning',
    exact: 'text-accent'
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="text-left text-sm text-muted border-b border">
            <th className="p-3">Type</th>
            <th className="p-3">Value</th>
            <th className="p-3">Reason</th>
            <th className="p-3">Source</th>
            <th className="p-3">Expires</th>
          </tr>
        </thead>
        <tbody>
          {allowlist.map(entry => (
            <tr key={entry.id} className="border-b border hover:bg-tertiary">
              <td className="p-3 text-sm">
                <span className={`px-2 py-0.5 rounded text-xs font-medium ${typeColors[entry.type] || ''} bg-current/20`}>
                  {entry.type}
                </span>
              </td>
              <td className="p-3 text-sm font-mono text-secondary">{entry.value}</td>
              <td className="p-3 text-sm text-secondary max-w-md truncate">{entry.reason}</td>
              <td className="p-3 text-sm text-muted">{entry.source}</td>
              <td className="p-3 text-sm text-muted">
                {entry.expiresAt ? new Date(entry.expiresAt).toLocaleDateString() : 'Never'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function RevisionsPanel({ policyId }: { policyId: string }) {
  const [revisions, setRevisions] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadRevisions()
  }, [policyId])

  async function loadRevisions() {
    try {
      // In production, call API for revisions
      setRevisions([])
    } catch (error) {
      console.error('Failed to load revisions:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) return <p className="text-center py-8">Loading revisions...</p>

  return (
    <div className="text-center py-8 text-muted">
      <p>Revision history not yet implemented</p>
      <p className="text-sm mt-2">API endpoint: GET /api/v1/policies/&lbrace;id&rbrace;/revisions</p>
    </div>
  )
}