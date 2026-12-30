// wafi-console - Layout component with sidebar navigation

import { Outlet, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.tsx'

const navItems = [
  { path: '/dashboard', label: 'Dashboard', icon: '📊' },
  { path: '/policies', label: 'Policies', icon: '📋' },
  { path: '/allowlist', label: 'Allowlist', icon: '✅' },
  { path: '/audit', label: 'Audit Log', icon: '📜' },
  { path: '/settings', label: 'Settings', icon: '⚙️' }
]

export function Layout() {
  const location = useLocation()
  const { user, logout } = useAuth()

  return (
    <div className="layout flex min-h-screen">
      <aside className="sidebar bg-secondary border-r border flex flex-col h-screen sticky top-0">
        <div className="p-4 border-b border">
          <h1 className="font-bold text-lg flex items-center gap-2">
            <span>🔒</span> Wafi-React
          </h1>
          <p className="text-xs text-muted mt-1">Control Plane</p>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded transition-colors ${
                  isActive ? 'bg-tertiary text-accent' : 'text-secondary hover:text-primary hover:bg-tertiary'
                }`
              }
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="w-8 h-8 rounded-full bg-accent flex items-center justify-center text-primary font-bold">
              {user?.name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{user?.name}</p>
              <p className="text-xs text-muted truncate">{user?.email}</p>
            </div>
            <button onClick={logout} className="text-xs text-danger hover:text-primary px-2 py-1 rounded">
              Logout
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 p-6 overflow-auto">
        <Outlet />
      </main>
    </div>
  )
}