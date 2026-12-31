// wafi-console - Policies list page

import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { policiesApi } from '../api/client'
import { navigateWithTransition } from '../utils/viewTransition'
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

export function Policies() {
  const navigate = useNavigate()
  const [policies, setPolicies] = useState<Policy[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)

  useEffect(() => {
    loadPolicies()
  }, [])

  useEffect(() => {
    const openCreate = () => setShowCreate(true)
    window.addEventListener('wafi:new-policy', openCreate)
    return () => window.removeEventListener('wafi:new-policy', openCreate)
  }, [])

  async function loadPolicies() {
    try {
      const data = await policiesApi.list()
      setPolicies(data)
    } catch (error) {
      console.error('Failed to load policies:', error)
    } finally {
      setLoading(false)
    }
  }

  async function handleCreate(value: PolicyFormValue) {
    try {
      await policiesApi.create(value)
      setShowCreate(false)
      await loadPolicies()
    } catch (error) {
      throw new Error(error instanceof Error ? error.message : 'Failed to create policy')
    }
  }

  if (loading) return <div className="loading">Loading policies...</div>

  return (
    <div className="policies-page">
      <header className="page-hero">
        <div>
          <p className="eyebrow">Perimeters</p>
          <h1 className="page-title">Policies</h1>
          <p className="page-sub">Draft, validate and deploy DNS firewall perimeters.</p>
        </div>
        <div className="hero-chips">
          <button
            className="px-4 py-2 bg-accent text-primary rounded font-medium hover:bg-accent-hover transition-colors"
            onClick={() => setShowCreate(true)}
          >
            + New Policy
          </button>
        </div>
      </header>

      {policies.length === 0 ? (
        <div className="bg-secondary rounded border p-8 text-center">
          <p className="text-muted mb-4">No policies yet</p>
          <button
            className="px-4 py-2 bg-accent text-primary rounded font-medium hover:bg-accent-hover transition-colors"
            onClick={() => setShowCreate(true)}
          >
            Create First Policy
          </button>
        </div>
      ) : (
        <div className="bg-secondary rounded border overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border text-left text-sm text-muted">
                <th className="p-4">Name</th>
                <th className="p-4">Status</th>
                <th className="p-4">TTL</th>
                <th className="p-4">Revision</th>
                <th className="p-4">Scopes</th>
                <th className="p-4">Rules</th>
                <th className="p-4">Updated</th>
                <th className="p-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {policies.map(policy => (
                <tr key={policy.id} className="border-b border hover:bg-tertiary transition-colors">
                  <td className="p-4">
                    <Link
                      to={`/policies/${policy.id}`}
                      className="font-medium hover:text-accent"
                      style={{ viewTransitionName: `policy-${policy.id}` }}
                      onClick={(event) => {
                        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                        event.preventDefault()
                        navigateWithTransition(navigate, `/policies/${policy.id}`)
                      }}
                    >
                      {policy.name}
                    </Link>
                    <p className="text-xs text-muted">{policy.id.slice(0, 8)}...</p>
                  </td>
                  <td className="p-4">
                    <StatusBadge status={policy.status} />
                  </td>
                  <td className="p-4 text-sm font-mono">{policy.ttlSec}s</td>
                  <td className="p-4 text-sm font-mono text-muted">
                    {policy.currentRevisionId ? policy.currentRevisionId.slice(0, 12) + '...' : '-'}
                  </td>
                  <td className="p-4 text-sm">{policy.scopes?.length || 0}</td>
                  <td className="p-4 text-sm">{policy.rules?.length || 0}</td>
                  <td className="p-4 text-sm text-muted">
                    {new Date(policy.updatedAt).toLocaleString()}
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <Link to={`/policies/${policy.id}/deploy`} className="px-3 py-1 bg-info text-primary rounded text-sm hover:bg-info/80 transition-colors">
                        Deploy
                      </Link>
                      {policy.status === 'draft' && (
                        <button
                          className="px-3 py-1 bg-danger text-primary rounded text-sm hover:bg-danger/80 transition-colors"
                          onClick={() => deletePolicy(policy.id)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Modal */}
      <div className={`modal ${showCreate ? '' : 'hidden'}`}>
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal-content policy-modal bg-secondary rounded border p-6" onClick={e => e.stopPropagation()}>
            <h2 className="text-xl font-bold mb-4">Create Policy</h2>
            <PolicyForm
              submitLabel="Create policy"
              onSubmit={handleCreate}
              onCancel={() => setShowCreate(false)}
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
    active: 'ACTIVE',
    canary: 'CANARY',
    plan_fige: 'PLAN_FIGE',
    draft: 'DRAFT',
    rolled_back: 'ROLLED BACK'
  }

  return (
    <span className={`px-2 py-1 rounded text-xs font-medium ${colors[status] || 'bg-muted/20 text-muted'}`}>
      {labels[status] || status.toUpperCase()}
    </span>
  )
}

async function deletePolicy(id: string) {
  if (!confirm('Delete this policy? This cannot be undone.')) return
  try {
    await policiesApi.delete(id)
    window.location.reload()
  } catch (error) {
    alert(`Failed to delete: ${error}`)
  }
}