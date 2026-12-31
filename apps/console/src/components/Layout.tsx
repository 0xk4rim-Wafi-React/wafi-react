// wafi-console - Application shell

import { useEffect, useState } from 'react'
import { NavLink, useLocation, useOutlet } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useAuth } from '../hooks/useAuth.tsx'
import { Icon, Logo, type IconName } from './Icon'
import { CommandPalette } from './CommandPalette'

const navItems: Array<{ path: string; label: string; icon: IconName; index: string }> = [
  { path: '/dashboard', label: 'Dashboard', icon: 'dashboard', index: '01' },
  { path: '/policies', label: 'Policies', icon: 'policies', index: '02' },
  { path: '/allowlist', label: 'Allowlist', icon: 'allowlist', index: '03' },
  { path: '/audit', label: 'Audit Log', icon: 'audit', index: '04' },
  { path: '/settings', label: 'Settings', icon: 'settings', index: '05' }
]

function Clock() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  return <span className="clock">{now.toISOString().slice(11, 19)} UTC</span>
}

export function Layout() {
  const location = useLocation()
  const outlet = useOutlet()
  const reduce = useReducedMotion()
  const { user, logout } = useAuth()
  const [online, setOnline] = useState<boolean | null>(null)
  const [collapsed, setCollapsed] = useState(
    () => typeof window !== 'undefined' && localStorage.getItem('wafi_sidebar') === 'collapsed'
  )
  const current = navItems.find(item => location.pathname.startsWith(item.path))?.label ?? 'Overview'

  useEffect(() => {
    let active = true

    const check = async () => {
      try {
        const response = await fetch('/api/v1/healthz', { cache: 'no-store' })
        if (active) setOnline(response.ok)
      } catch {
        if (active) setOnline(false)
      }
    }

    check()
    const id = setInterval(check, 30000)
    return () => {
      active = false
      clearInterval(id)
    }
  }, [])

  const toggleSidebar = () => {
    setCollapsed(value => {
      const next = !value
      localStorage.setItem('wafi_sidebar', next ? 'collapsed' : 'expanded')
      return next
    })
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar${collapsed ? ' is-collapsed' : ''}`}>
        <div className="brand">
          <Logo />
          <div className="brand-copy">
            <h1>WAFI<span>//</span>REACT</h1>
            <p>Iron Dome · DNS Firewall</p>
          </div>
          <button
            className="sidebar-toggle"
            onClick={toggleSidebar}
            aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
            aria-expanded={!collapsed}
          >
            <Icon name="chevron" size={14} />
          </button>
        </div>

        <div className="signal-spine" aria-hidden="true">
          <span />
        </div>

        <div className="sidebar-section">Operations</div>
        <nav className="nav">
          {navItems.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              title={item.label}
              className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="nav-pill"
                      className="nav-pill"
                      transition={{ type: 'spring', stiffness: 520, damping: 42 }}
                    />
                  )}
                  <Icon name={item.icon} />
                  <span className="nav-label">{item.label}</span>
                  <span className="nav-index">{item.index}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-core">
          <span className="core-radar" aria-hidden="true"><span /></span>
          <div className="core-copy">
            <span>Manifest sync</span>
            <span className="mono">operational · v0.0.0</span>
          </div>
        </div>

        <div className="sidebar-status">
          <span className={online === false ? 'dot dot-danger' : 'dot'} />
          <span className="status-text">{online === false ? 'Control plane offline' : 'Control plane online'}</span>
          <span className="mono status-version">v0.0.0</span>
        </div>

        <div className="sidebar-footer">
          <div className="user-card">
            <div className="avatar">{user?.name?.charAt(0).toUpperCase() || 'U'}</div>
            <div className="user-meta">
              <p>{user?.name ?? 'Operator'}</p>
              <p>{user?.email ?? ''}</p>
            </div>
            <button className="logout" onClick={logout} title="Sign out" aria-label="Sign out">
              <Icon name="logout" size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-title">
            <span className="eyebrow">Iron Dome</span>
            <span className="topbar-sep">/</span>
            <span className="topbar-page">{current}</span>
          </div>
          <div className="topbar-right">
            <CommandPalette />
            <span className="status-pill">
              <span className={online === false ? 'dot dot-danger' : 'dot'} />
              <span>{online === false ? 'System degraded' : 'All systems nominal'}</span>
            </span>
            <Clock />
          </div>
        </header>

        <main className="page-content">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={reduce ? false : { opacity: 0, y: 14, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10, filter: 'blur(4px)' }}
              transition={{ duration: reduce ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }}
            >
              {outlet}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  )
}
