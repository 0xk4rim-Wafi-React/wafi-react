// wafi-console - Full policy editor form

import { useState } from 'react'
import type { FormEvent } from 'react'

export interface PolicyFormValue {
  name: string
  ttlSec: number
  scopes: Array<{ name: string; type: string; targets: string[] }>
  rules: Array<{ type: string; value: string; action: string; severity: string }>
  allowlist: Array<{ type: string; value: string; reason: string; source: string }>
}

interface ScopeRow {
  name: string
  type: string
  targets: string
}

interface RuleRow {
  type: string
  value: string
  action: string
  severity: string
}

interface AllowlistRow {
  type: string
  value: string
  reason: string
  source: string
}

interface PolicyFormProps {
  initial?: {
    name?: string
    ttlSec?: number
    scopes?: Array<{ name: string; type: string; targets: string[] }>
    rules?: Array<{ type: string; value: string; action: string; severity: string }>
    allowlist?: Array<{ type: string; value: string; reason: string; source: string }>
  }
  submitLabel: string
  onSubmit: (value: PolicyFormValue) => Promise<void>
  onCancel: () => void
}

const SCOPE_NAMES = ['site-web-prod', 'api-gateway', 'lab-dmz', 'workstations-vrf']
const SCOPE_TYPES = ['dns', 'ip', 'edge']
const RULE_TYPES = ['rpz', 'cidr', 'doh', 'dot', 'geoip']
const RULE_ACTIONS = ['nxdomain', 'drop', 'challenge', 'lockdown']
const SEVERITIES = ['low', 'medium', 'high', 'critical']
const ALLOWLIST_TYPES = ['domain', 'cidr', 'exact']
const ALLOWLIST_SOURCES = ['api', 'git']

const DEFAULT_ALLOWLIST: AllowlistRow[] = [
  { type: 'domain', value: 'auth.example.com', reason: 'Authentication', source: 'api' },
  { type: 'domain', value: 'ntp.example.com', reason: 'Time sync', source: 'api' },
  { type: 'domain', value: 'monitoring.example.com', reason: 'Monitoring', source: 'api' },
  { type: 'domain', value: 'payments.example.com', reason: 'Payment', source: 'api' }
]

export function PolicyForm({ initial, submitLabel, onSubmit, onCancel }: PolicyFormProps) {
  const [name, setName] = useState(initial?.name ?? '')
  const [ttlSec, setTtlSec] = useState(initial?.ttlSec ?? 3600)
  const [scopes, setScopes] = useState<ScopeRow[]>(
    initial?.scopes?.map(scope => ({ name: scope.name, type: scope.type, targets: scope.targets.join(', ') })) ?? [
      { name: 'lab-dmz', type: 'dns', targets: 'lab.wafi.local' }
    ]
  )
  const [rules, setRules] = useState<RuleRow[]>(
    initial?.rules?.map(rule => ({ type: rule.type, value: rule.value, action: rule.action, severity: rule.severity })) ?? [
      { type: 'rpz', value: 'malware.example', action: 'nxdomain', severity: 'high' }
    ]
  )
  const [allowlist, setAllowlist] = useState<AllowlistRow[]>(
    initial?.allowlist?.map(entry => ({ type: entry.type, value: entry.value, reason: entry.reason, source: entry.source })) ??
      DEFAULT_ALLOWLIST
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function updateScope(index: number, patch: Partial<ScopeRow>) {
    setScopes(rows => rows.map((row, i) => i === index ? { ...row, ...patch } : row))
  }

  function updateRule(index: number, patch: Partial<RuleRow>) {
    setRules(rows => rows.map((row, i) => i === index ? { ...row, ...patch } : row))
  }

  function updateAllowlist(index: number, patch: Partial<AllowlistRow>) {
    setAllowlist(rows => rows.map((row, i) => i === index ? { ...row, ...patch } : row))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onSubmit({
        name: name.trim(),
        ttlSec: Number(ttlSec),
        scopes: scopes.map(scope => ({
          name: scope.name,
          type: scope.type,
          targets: scope.targets.split(',').map(value => value.trim()).filter(Boolean)
        })),
        rules: rules.map(rule => ({
          type: rule.type,
          value: rule.value.trim(),
          action: rule.action,
          severity: rule.severity
        })),
        allowlist: allowlist.map(entry => ({
          type: entry.type,
          value: entry.value.trim(),
          reason: entry.reason.trim(),
          source: entry.source
        }))
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="policy-form" onSubmit={submit}>
      <div className="policy-form-grid">
        <label className="login-field">
          <span>Name</span>
          <input value={name} onChange={event => setName(event.target.value)} placeholder="Production DNS firewall" required />
        </label>
        <label className="login-field">
          <span>TTL seconds</span>
          <input type="number" min={300} max={86400} value={ttlSec} onChange={event => setTtlSec(Number(event.target.value))} required />
        </label>
      </div>

      <section className="policy-section">
        <div className="policy-section-head">
          <h3>Scopes</h3>
          <button type="button" className="policy-add" onClick={() => setScopes(rows => [...rows, { name: 'lab-dmz', type: 'dns', targets: '' }])}>+ Scope</button>
        </div>
        {scopes.map((scope, index) => (
          <div className="policy-row" key={index}>
            <select value={scope.name} onChange={event => updateScope(index, { name: event.target.value })}>
              {SCOPE_NAMES.map(value => <option key={value} value={value}>{value}</option>)}
            </select>
            <select value={scope.type} onChange={event => updateScope(index, { type: event.target.value })}>
              {SCOPE_TYPES.map(value => <option key={value} value={value}>{value}</option>)}
            </select>
            <input value={scope.targets} onChange={event => updateScope(index, { targets: event.target.value })} placeholder="target1, target2" />
            <button type="button" className="policy-remove" onClick={() => setScopes(rows => rows.filter((_, i) => i !== index))}>Remove</button>
          </div>
        ))}
      </section>

      <section className="policy-section">
        <div className="policy-section-head">
          <h3>Rules</h3>
          <button type="button" className="policy-add" onClick={() => setRules(rows => [...rows, { type: 'rpz', value: '', action: 'nxdomain', severity: 'high' }])}>+ Rule</button>
        </div>
        {rules.map((rule, index) => (
          <div className="policy-row" key={index}>
            <select value={rule.type} onChange={event => updateRule(index, { type: event.target.value })}>
              {RULE_TYPES.map(value => <option key={value} value={value}>{value}</option>)}
            </select>
            <input value={rule.value} onChange={event => updateRule(index, { value: event.target.value })} placeholder="malware.example" />
            <select value={rule.action} onChange={event => updateRule(index, { action: event.target.value })}>
              {RULE_ACTIONS.map(value => <option key={value} value={value}>{value}</option>)}
            </select>
            <select value={rule.severity} onChange={event => updateRule(index, { severity: event.target.value })}>
              {SEVERITIES.map(value => <option key={value} value={value}>{value}</option>)}
            </select>
            <button type="button" className="policy-remove" onClick={() => setRules(rows => rows.filter((_, i) => i !== index))}>Remove</button>
          </div>
        ))}
      </section>

      <section className="policy-section">
        <div className="policy-section-head">
          <h3>Survival allowlist</h3>
          <button type="button" className="policy-add" onClick={() => setAllowlist(rows => [...rows, { type: 'domain', value: '', reason: '', source: 'api' }])}>+ Entry</button>
        </div>
        <p className="policy-hint">Authentication, NTP, monitoring and payment entries are required by the validator.</p>
        {allowlist.map((entry, index) => (
          <div className="policy-row" key={index}>
            <select value={entry.type} onChange={event => updateAllowlist(index, { type: event.target.value })}>
              {ALLOWLIST_TYPES.map(value => <option key={value} value={value}>{value}</option>)}
            </select>
            <input value={entry.value} onChange={event => updateAllowlist(index, { value: event.target.value })} placeholder="auth.example.com" />
            <input value={entry.reason} onChange={event => updateAllowlist(index, { reason: event.target.value })} placeholder="Reason" />
            <select value={entry.source} onChange={event => updateAllowlist(index, { source: event.target.value })}>
              {ALLOWLIST_SOURCES.map(value => <option key={value} value={value}>{value}</option>)}
            </select>
            <button type="button" className="policy-remove" onClick={() => setAllowlist(rows => rows.filter((_, i) => i !== index))}>Remove</button>
          </div>
        ))}
      </section>

      {error && <p className="login-error">{error}</p>}

      <div className="policy-form-actions">
        <button type="button" className="px-4 py-2 text-secondary hover:text-primary" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="submit" className="action-button primary" disabled={busy}>{busy ? 'Saving...' : submitLabel}</button>
      </div>
    </form>
  )
}
