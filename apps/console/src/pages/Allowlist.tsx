// wafi-console - Allowlist management page

import { useEffect, useState } from 'react'
import { allowlistApi } from '../api/client'

interface AllowlistEntry {
  id: string
  type: 'domain' | 'cidr' | 'exact'
  value: string
  reason: string
  source: 'git' | 'api'
  expiresAt?: string
  createdAt: string
}

export function Allowlist() {
  const [entries, setEntries] = useState<AllowlistEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<AllowlistEntry | null>(null)
  const [syncing, setSyncing] = useState(false)

  useEffect(() => {
    loadEntries()
  }, [])

  async function loadEntries() {
    try {
      const data = await allowlistApi.list()
      setEntries(data)
    } catch (error) {
      console.error('Failed to load allowlist:', error)
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const formData = new FormData(form)
    const data = {
      type: formData.get('type') as 'domain' | 'cidr' | 'exact',
      value: formData.get('value') as string,
      reason: formData.get('reason') as string,
      source: 'api' as const
    }

    try {
      if (editing) {
        // In production: PATCH /api/v1/allowlist/:id
        await allowlistApi.create(data) // Simplified
      } else {
        await allowlistApi.create(data)
      }
      setShowModal(false)
      setEditing(null)
      form.reset()
      await loadEntries()
    } catch (error) {
      alert(`Failed to save: ${error}`)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this allowlist entry?')) return
    try {
      await allowlistApi.delete(id)
      await loadEntries()
    } catch (error) {
      alert(`Failed to delete: ${error}`)
    }
  }

  async function handleSync() {
    try {
      setSyncing(true)
      // In production, this would fetch from Git
      const mockEntries = [
        { type: 'domain', value: 'auth.example.com', reason: 'Auth service', source: 'git' },
        { type: 'domain', value: 'ntp.example.com', reason: 'NTP', source: 'git' },
        { type: 'domain', value: 'monitoring.example.com', reason: 'Monitoring', source: 'git' },
        { type: 'domain', value: 'payment.example.com', reason: 'Payment', source: 'git' }
      ]
      await allowlistApi.sync(mockEntries)
      await loadEntries()
    } catch (error) {
      alert(`Sync failed: ${error}`)
    } finally {
      setSyncing(false)
    }
  }

  if (loading) return <div className="loading">Loading allowlist...</div>

  const criticalTypes = ['domain']
  const missingCritical = criticalTypes.filter(
    ct => !entries.some(e => e.type === ct && (!e.expiresAt || new Date(e.expiresAt) > new Date()))
  )

  return (
    <div className="allowlist-page">
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Survival Allowlist</h1>
          <p className="text-secondary mt-1">Critical infrastructure domains that must never be blocked</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="px-4 py-2 border border rounded text-sm hover:bg-tertiary transition-colors" onClick={handleSync} disabled={syncing}>
            {syncing ? '🔄 Syncing...' : '🔄 Sync from Git'}
          </button>
          <button className="px-4 py-2 bg-accent text-primary rounded font-medium hover:bg-accent-hover transition-colors" onClick={() => { setEditing(null); setShowModal(true); }}>
            + Add Entry
          </button>
        </div>
      </header>

      {missingCritical.length > 0 && (
        <div className="mb-6 p-4 bg-danger/10 border border-danger rounded">
          <h3 className="font-bold text-danger mb-2">⚠️ Survival Allowlist Incomplete</h3>
          <p className="text-sm text-secondary">
            Missing critical types: <strong>{missingCritical.join(', ')}</strong>. Policies cannot be deployed until these are added.
          </p>
        </div>
      )}

      <div className="bg-secondary rounded border overflow-hidden">
        {entries.length === 0 ? (
          <div className="p-8 text-center text-muted">
            <p>No allowlist entries</p>
            <button className="mt-3 px-4 py-2 bg-accent text-primary rounded hover:bg-accent-hover" onClick={() => { setEditing(null); setShowModal(true); }}>
              Add First Entry
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-muted border-b border">
                  <th className="p-4">Type</th>
                  <th className="p-4">Value</th>
                  <th className="p-4">Reason</th>
                  <th className="p-4">Source</th>
                  <th className="p-4">Expires</th>
                  <th className="p-4">Created</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {entries.map(entry => (
                  <tr key={entry.id} className="border-b border hover:bg-tertiary">
                    <td className="p-4">
                      <TypeBadge type={entry.type} />
                    </td>
                    <td className="p-4 font-mono text-sm text-secondary">{entry.value}</td>
                    <td className="p-4 text-sm text-secondary max-w-md truncate">{entry.reason}</td>
                    <td className="p-4 text-sm">
                      <span className={`px-2 py-0.5 rounded text-xs ${entry.source === 'git' ? 'bg-info/20 text-info' : 'bg-accent/20 text-accent'}`}>
                        {entry.source.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-4 text-sm text-muted">
                      {entry.expiresAt
                        ? (new Date(entry.expiresAt) < new Date() ? <span className="text-danger">Expired</span> : new Date(entry.expiresAt).toLocaleDateString())
                        : 'Never'}
                    </td>
                    <td className="p-4 text-sm text-muted">{new Date(entry.createdAt).toLocaleDateString()}</td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <button className="px-2 py-1 text-sm text-secondary hover:text-primary" onClick={() => { setEditing(entry); setShowModal(true); }}>
                          Edit
                        </button>
                        <button className="px-2 py-1 text-sm text-danger hover:text-primary" onClick={() => handleDelete(entry.id)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      <div className={`modal ${showModal ? '' : 'hidden'}`}>
        <div className="modal-overlay" onClick={() => { setShowModal(false); setEditing(null); }}>
          <div className="modal-content bg-secondary rounded border p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
            <h2 className="text-xl font-bold mb-4">{editing ? 'Edit Entry' : 'Add Allowlist Entry'}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm text-secondary mb-1">Type</label>
                <select name="type" className="w-full" defaultValue={editing?.type || 'domain'}>
                  <option value="domain">Domain (subdomain match)</option>
                  <option value="cidr">CIDR (IP range)</option>
                  <option value="exact">Exact match</option>
                </select>
              </div>
              <div>
                <label className="block text-sm text-secondary mb-1">Value</label>
                <input name="value" type="text" required placeholder="auth.example.com" className="w-full" defaultValue={editing?.value || ''} />
              </div>
              <div>
                <label className="block text-sm text-secondary mb-1">Reason</label>
                <textarea name="reason" required placeholder="Why this must never be blocked" className="w-full min-h-[80px]" defaultValue={editing?.reason || ''} />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" className="px-4 py-2 text-secondary hover:text-primary" onClick={() => { setShowModal(false); setEditing(null); }}>
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 bg-accent text-primary rounded font-medium hover:bg-accent-hover transition-colors">
                  {editing ? 'Update' : 'Add'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}

function TypeBadge({ type }: { type: string }) {
  const colors: Record<string, string> = {
    domain: 'bg-info/20 text-info',
    cidr: 'bg-warning/20 text-warning',
    exact: 'bg-accent/20 text-accent'
  }
  return <span className={`px-2 py-0.5 rounded text-xs font-medium ${colors[type] || ''}`}>{type}</span>
}