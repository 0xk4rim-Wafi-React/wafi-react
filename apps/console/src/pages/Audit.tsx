// wafi-console - Audit log page

import { useEffect, useState } from 'react'
import { auditApi } from '../api/client'

interface AuditEntry {
  id: string
  tenantId: string
  revisionId?: string
  actorId: string
  actorRole: string
  action: string
  diff?: any
  metadata?: any
  timestamp: string
  actor?: { name: string; email: string }
  revision?: { id: string }
}

export function Audit() {
  const [entries, setEntries] = useState<AuditEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const limit = 50

  useEffect(() => {
    loadEntries()
  }, [page])

  async function loadEntries() {
    try {
      const data = await auditApi.list({ limit, offset: page * limit })
      setEntries(data)
    } catch (error) {
      console.error('Failed to load audit log:', error)
    } finally {
      setLoading(false)
    }
  }

  const actionColors: Record<string, string> = {
    create_policy: 'text-info',
    update_policy: 'text-warning',
    delete_policy: 'text-danger',
    create_revision: 'text-accent',
    deploy_canary: 'text-warning',
    promote_global: 'text-accent',
    rollback: 'text-danger',
    create_allowlist: 'text-info',
    update_allowlist: 'text-warning',
    delete_allowlist: 'text-danger',
    webauthn_verify: 'text-accent'
  }

  const actionIcons: Record<string, string> = {
    create_policy: '📋', update_policy: '✏️', delete_policy: '🗑️',
    create_revision: '📦', deploy_canary: '🐤', promote_global: '🌍', rollback: '🔄',
    create_allowlist: '✅', update_allowlist: '📝', delete_allowlist: '🗑️',
    webauthn_verify: '🔐'
  }

  if (loading) return <div className="loading">Loading audit log...</div>

  return (
    <div className="audit-page">
      <header className="page-hero">
        <div>
          <p className="eyebrow">Compliance</p>
          <h1 className="page-title">Audit Log</h1>
          <p className="page-sub">Every administrative action, actor and revision, in order.</p>
        </div>
        <div className="hero-chips">
          <span className="chip">Immutable trail</span>
        </div>
      </header>

      <div className="bg-secondary rounded border overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="text-left text-sm text-muted border-b border">
              <th className="p-4">Time</th>
              <th className="p-4">Actor</th>
              <th className="p-4">Role</th>
              <th className="p-4">Action</th>
              <th className="p-4">Revision</th>
              <th className="p-4">Details</th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-muted">No audit entries</td>
              </tr>
            ) : (
              entries.map(entry => (
                <tr key={entry.id} className="border-b border hover:bg-tertiary">
                  <td className="p-4 text-sm font-mono text-secondary">{new Date(entry.timestamp).toLocaleString()}</td>
                  <td className="p-4 text-sm">
                    <div className="font-medium">{entry.actor?.name || entry.actorId.slice(0, 8)}</div>
                    <div className="text-xs text-muted">{entry.actor?.email || ''}</div>
                  </td>
                  <td className="p-4 text-sm">
                    <span className="px-2 py-0.5 rounded text-xs bg-tertiary">{entry.actorRole}</span>
                  </td>
                  <td className="p-4">
                    <span className={`flex items-center gap-1 font-medium ${actionColors[entry.action] || ''}`}>
                      <span>{actionIcons[entry.action] || '📝'}</span>
                      <span className="text-sm">{entry.action.replace(/_/g, ' ').toUpperCase()}</span>
                    </span>
                  </td>
                  <td className="p-4 text-sm font-mono text-muted">
                    {entry.revisionId ? entry.revisionId.slice(0, 12) + '...' : '-'}
                  </td>
                  <td className="p-4 text-sm text-secondary max-w-md">
                    {entry.diff ? JSON.stringify(entry.diff).slice(0, 100) + '...' : entry.metadata ? JSON.stringify(entry.metadata).slice(0, 100) + '...' : '-'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {entries.length > 0 && (
          <div className="p-4 border-t border flex items-center justify-between">
            <span className="text-sm text-secondary">Page {page + 1}</span>
            <div className="flex gap-2">
              <button className="px-3 py-1 border border rounded text-sm hover:bg-tertiary" onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}>
                Previous
              </button>
              <button className="px-3 py-1 border border rounded text-sm hover:bg-tertiary" onClick={() => setPage(p => p + 1)}>
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}