import { useMemo, useState } from 'react'
import {
  Bell,
  ChevronDown,
  CircleHelp,
  Menu,
  Search,
  ShieldCheck,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { navigationItems } from '../config/navigation'
import NotificationPanel, { type NotificationItem } from './NotificationPanel'
import SearchBar from './SearchBar'

type AppHeaderProps = {
  onOpenMobileMenu: () => void
}

const initialNotifications: NotificationItem[] = [
  {
    id: 'N-01',
    title: '3 records are due this week',
    detail: 'Fire safety and training records need review.',
    time: '12 minutes ago',
  },
  {
    id: 'N-02',
    title: 'Corrective action assigned',
    detail: 'Machine guard repair · Production line 2.',
    time: '1 hour ago',
  },
  {
    id: 'N-03',
    title: 'Monthly HSE snapshot is ready',
    detail: 'November 2026 performance summary.',
    time: 'Yesterday',
  },
]

function AppHeader({ onOpenMobileMenu }: AppHeaderProps) {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [notifications, setNotifications] = useState(initialNotifications)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const matches = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    if (!normalizedSearch) return []
    return navigationItems
      .filter((item) => item.label.toLowerCase().includes(normalizedSearch))
      .slice(0, 5)
  }, [search])

  const openFirstMatch = () => {
    if (matches[0]) {
      navigate(matches[0].path)
      setSearch('')
    }
  }

  return (
    <header className="app-header">
      <button className="icon-button mobile-menu-button" onClick={onOpenMobileMenu} aria-label="Open navigation">
        <Menu size={20} />
      </button>
      <div className="header-search-area">
        <SearchBar
          value={search}
          onChange={setSearch}
          onSubmit={openFirstMatch}
          placeholder="Search modules..."
          label="Search HSE modules"
        />
        {search.trim() && (
          <div className="search-suggestions" role="listbox" aria-label="Matching modules">
            {matches.length > 0 ? matches.map((item) => {
              const Icon = item.icon
              return (
                <button
                  type="button"
                  key={item.id}
                  role="option"
                  aria-selected="false"
                  onClick={() => {
                    navigate(item.path)
                    setSearch('')
                  }}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </button>
              )
            }) : (
              <div className="search-no-results"><Search size={15} /> No modules match “{search}”</div>
            )}
          </div>
        )}
      </div>

      <div className="header-actions">
        <div className="header-help-wrap">
          <button
            type="button"
            className={`icon-button header-help ${helpOpen ? 'is-selected' : ''}`}
            onClick={() => setHelpOpen((isOpen) => !isOpen)}
            aria-expanded={helpOpen}
            aria-label="About this workspace"
          >
            <CircleHelp size={18} />
          </button>
          {helpOpen && (
            <div className="help-popover">
              <strong>HSEHUB Phase 1</strong>
              <span>Foundation preview with sample data. Authentication and connected services are not configured.</span>
              <button type="button" onClick={() => setHelpOpen(false)}>Got it</button>
            </div>
          )}
        </div>
        <div className="header-notification-wrap">
          <button
            type="button"
            className={`icon-button notification-trigger ${notificationsOpen ? 'is-selected' : ''}`}
            onClick={() => setNotificationsOpen((isOpen) => !isOpen)}
            aria-label={`Notifications, ${notifications.length} unread`}
            aria-expanded={notificationsOpen}
          >
            <Bell size={18} />
            {notifications.length > 0 && <span className="notification-count">{notifications.length}</span>}
          </button>
          {notificationsOpen && (
            <NotificationPanel
              notifications={notifications}
              onDismiss={(id) => setNotifications((current) => current.filter((item) => item.id !== id))}
              onMarkAllRead={() => setNotifications([])}
              onClose={() => setNotificationsOpen(false)}
            />
          )}
        </div>
        <div className="header-divider" />
        <div className="workspace-profile">
          <span className="profile-avatar">JD</span>
          <span className="profile-copy">
            <strong>Jordan Davis</strong>
            <small><ShieldCheck size={11} /> HSE Manager · Demo</small>
          </span>
          <ChevronDown size={15} className="profile-chevron" />
        </div>
      </div>
    </header>
  )
}

export default AppHeader
