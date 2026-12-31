// wafi-console - Command palette (Cmd/Ctrl+K)

import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.tsx'
import { Icon, type IconName } from './Icon'

interface Command {
  id: string
  label: string
  hint: string
  icon?: IconName
  glyph?: string
  run: () => void
}

export function CommandPalette() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [flash, setFlash] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const navigate = useNavigate()
  const { logout } = useAuth()

  const commands = useMemo<Command[]>(() => [
    { id: 'dashboard', label: 'Dashboard', hint: 'Overview · command center', icon: 'dashboard', run: () => navigate('/dashboard') },
    { id: 'policies', label: 'Policies', hint: 'Perimeters · draft to deploy', icon: 'policies', run: () => navigate('/policies') },
    { id: 'allowlist', label: 'Allowlist', hint: 'Survival · never block', icon: 'allowlist', run: () => navigate('/allowlist') },
    { id: 'audit', label: 'Audit log', hint: 'Compliance · immutable', icon: 'audit', run: () => navigate('/audit') },
    { id: 'settings', label: 'Settings', hint: 'System · keys · integrations', icon: 'settings', run: () => navigate('/settings') },
    {
      id: 'new-policy',
      label: 'New policy',
      hint: 'Create a draft perimeter',
      glyph: '+',
      run: () => {
        navigate('/policies')
        window.setTimeout(() => window.dispatchEvent(new Event('wafi:new-policy')), 120)
      }
    },
    {
      id: 'copy-jwks',
      label: 'Copy JWKS endpoint',
      hint: '/.well-known/jwks.json',
      glyph: '⌘',
      run: () => {
        navigator.clipboard.writeText(`${window.location.origin}/.well-known/jwks.json`)
          .then(() => setFlash('JWKS endpoint copied'))
          .catch(() => setFlash('Copy failed'))
        window.setTimeout(() => setOpen(false), 700)
      }
    },
    {
      id: 'logout',
      label: 'Sign out',
      hint: 'Close the operator session',
      glyph: '⏻',
      run: () => {
        logout()
        navigate('/login')
      }
    }
  ], [navigate, logout])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return commands
    return commands.filter(command => `${command.label} ${command.hint}`.toLowerCase().includes(q))
  }, [commands, query])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen(value => !value)
      }
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActive(0)
    setFlash(null)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focus = window.setTimeout(() => inputRef.current?.focus(), 40)
    return () => {
      document.body.style.overflow = previous
      window.clearTimeout(focus)
    }
  }, [open])

  useEffect(() => {
    setActive(0)
  }, [query])

  const run = (command: Command | undefined) => {
    if (!command) return
    if (command.id === 'copy-jwks') {
      command.run()
      return
    }
    command.run()
    setOpen(false)
  }

  const onInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive(index => Math.min(index + 1, filtered.length - 1))
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive(index => Math.max(index - 1, 0))
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      run(filtered[active])
    }
  }

  return (
    <>
      <button
        type="button"
        className="cmdk-trigger"
        onClick={() => setOpen(true)}
        aria-label="Open command palette"
      >
        <span>Search</span>
        <kbd>⌘K</kbd>
      </button>

      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              className="cmdk-layer"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              <div className="cmdk-backdrop" onClick={() => setOpen(false)} />
              <motion.div
                className="cmdk"
                role="dialog"
                aria-modal="true"
                aria-label="Command palette"
                initial={{ opacity: 0, y: 16, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.98 }}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              >
                <div className="cmdk-search">
                  <span className="cmdk-glyph" aria-hidden="true">⌕</span>
                  <input
                    ref={inputRef}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    onKeyDown={onInputKeyDown}
                    placeholder="Search pages or actions"
                    aria-label="Search commands"
                  />
                  <kbd>esc</kbd>
                </div>

                <div className="cmdk-list" role="listbox" aria-label="Commands">
                  {filtered.map((command, index) => (
                    <button
                      key={command.id}
                      type="button"
                      role="option"
                      aria-selected={index === active}
                      className={`cmdk-item${index === active ? ' is-active' : ''}`}
                      onMouseEnter={() => setActive(index)}
                      onClick={() => run(command)}
                    >
                      <span className="cmdk-icon" aria-hidden="true">
                        {command.icon ? <Icon name={command.icon} size={16} /> : command.glyph}
                      </span>
                      <span className="cmdk-item-label">{command.label}</span>
                      <span className="cmdk-item-hint">{command.hint}</span>
                    </button>
                  ))}
                  {filtered.length === 0 && <p className="cmdk-empty">No matching command</p>}
                </div>

                <div className="cmdk-foot">
                  <span>↑↓ navigate · ↵ select</span>
                  {flash ? <span className="cmdk-flash">{flash}</span> : <span>Wafi-React · Control plane</span>}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  )
}
