// wafi-console - Main App component

import { Routes, Route, Navigate } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Dashboard } from './pages/Dashboard'
import { Policies } from './pages/Policies'
import { PolicyDetail } from './pages/PolicyDetail'
import { DeployCockpit } from './pages/DeployCockpit'
import { Allowlist } from './pages/Allowlist'
import { Audit } from './pages/Audit'
import { Settings } from './pages/Settings'
import { useAuth } from './hooks/useAuth.tsx'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="loading">Loading...</div>
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

export function App() {
  return (
    <ProtectedRoute>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/policies" element={<Policies />} />
          <Route path="/policies/:id" element={<PolicyDetail />} />
          <Route path="/policies/:id/deploy" element={<DeployCockpit />} />
          <Route path="/allowlist" element={<Allowlist />} />
          <Route path="/audit" element={<Audit />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Routes>
    </ProtectedRoute>
  )
}