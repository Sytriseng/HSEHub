import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { navigationItems, navigationSections } from '../config/navigation'

type AppSidebarProps = {
  collapsed: boolean
  mobileOpen: boolean
  onToggleCollapsed: () => void
  onCloseMobile: () => void
}

function AppSidebar({
  collapsed,
  mobileOpen,
  onToggleCollapsed,
  onCloseMobile,
}: AppSidebarProps) {
  return (
    <>
      {mobileOpen && <button className="sidebar-backdrop" onClick={onCloseMobile} aria-label="Close navigation" />}
      <aside
        className={`app-sidebar ${collapsed ? 'is-collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}
        aria-label="Main navigation"
      >
        <div className="sidebar-brand">
          <NavLink to="/" className="brand-link" aria-label="HSEHUB dashboard" onClick={onCloseMobile}>
            <span className="brand-mark"><span>H</span></span>
            <span className="brand-copy">
              <strong>HSE<span>HUB</span></strong>
              <small>SAFETY MANAGEMENT</small>
            </span>
          </NavLink>
          <button className="icon-button sidebar-mobile-close" onClick={onCloseMobile} aria-label="Close menu">
            <X size={18} />
          </button>
        </div>

        <div className="sidebar-company">
          <div className="company-avatar">N</div>
          <div className="company-copy">
            <strong>Northstar Industries</strong>
            <span>Single company workspace</span>
          </div>
          <span className="company-menu-dot" aria-hidden="true">···</span>
        </div>

        <nav className="sidebar-navigation">
          {navigationSections.map((section) => (
            <div className="nav-section" key={section}>
              <div className="nav-section-title">{section}</div>
              {navigationItems
                .filter((item) => item.section === section)
                .map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.id}
                      to={item.path}
                      end={item.path === '/'}
                      className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                      title={collapsed ? item.label : undefined}
                      onClick={onCloseMobile}
                    >
                      <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
                      <span>{item.label}</span>
                    </NavLink>
                  )
                })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-phase">
            <span className="phase-indicator" />
            <div>
              <strong>Phase 1 foundation</strong>
              <span>Demo environment</span>
            </div>
          </div>
          <button
            type="button"
            className="sidebar-collapse"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
            <span>Collapse menu</span>
          </button>
        </div>
      </aside>
    </>
  )
}

export default AppSidebar
