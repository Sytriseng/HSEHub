import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import AppHeader from '../components/AppHeader'
import AppSidebar from '../components/AppSidebar'

function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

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
          <span>© 2026 HSEHUB · Integrated Health, Safety & Environment Management System</span>
          <span><span className="footer-status-dot" /> Demo environment</span>
        </footer>
      </div>
    </div>
  )
}

export default AppLayout
