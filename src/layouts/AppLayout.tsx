import { useState } from 'react'
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom'
import { LoaderCircle, RefreshCw, ShieldAlert } from 'lucide-react'
import AppHeader from '../components/AppHeader'
import AppSidebar from '../components/AppSidebar'
import { useAuth } from '../context/useAuth'

function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { status, error, refresh } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <main className="workspace-gate" aria-live="polite">
        <div className="workspace-gate-card">
          <span className="workspace-gate-icon"><LoaderCircle size={22} className="is-spinning" /></span>
          <h1>Loading your workspace</h1>
          <p>Verifying your secure HSEHUB session.</p>
        </div>
      </main>
    )
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (status === 'error') {
    return (
      <main className="workspace-gate">
        <div className="workspace-gate-card">
          <span className="workspace-gate-icon workspace-gate-icon-error"><ShieldAlert size={22} /></span>
          <h1>Workspace unavailable</h1>
          <p role="alert">{error ?? 'HSEHUB could not verify your session.'}</p>
          <div className="workspace-gate-actions">
            <button type="button" className="button button-primary" onClick={() => void refresh()}>
              <RefreshCw size={16} /> Retry
            </button>
            <Link className="button button-secondary" to="/login">Go to sign in</Link>
          </div>
        </div>
      </main>
    )
  }

  return (
    <div className={`app-shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <AppSidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onToggleCollapsed={() => setCollapsed((isCollapsed) => !isCollapsed)}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="app-main">
        <AppHeader onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="app-content">
          <Outlet />
        </main>
        <footer className="app-footer">
          <span>HSEHUB · Health, safety & environment workspace</span>
          <span><span className="footer-status-dot" /> Secure session</span>
        </footer>
      </div>
    </div>
  )
}

export default AppLayout
