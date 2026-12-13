import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import {
  Bell,
  ChevronDown,
  CircleHelp,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { navigationItems } from '../config/navigation'
import { moduleReadPermissions } from '../config/moduleFields'
import { useAuth } from '../context/useAuth'
import { api } from '../services/api'
import NotificationPanel, { type NotificationItem } from './NotificationPanel'
import SearchBar from './SearchBar'

type AppHeaderProps = {
  onOpenMobileMenu: () => void
}

type ApiNotification = {
  id: string
  title: string
  message: string
  link: string | null
  read_at: string | null
  created_at: string
}

function AppHeader({ onOpenMobileMenu }: AppHeaderProps) {
  const navigate = useNavigate()
  const { user, hasPermission, signOut } = useAuth()
  const [search, setSearch] = useState('')
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [notificationsLoading, setNotificationsLoading] = useState(true)
  const [notificationsError, setNotificationsError] = useState<string | null>(null)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [activeMatchIndex, setActiveMatchIndex] = useState(-1)
  const unreadCount = notifications.filter((item) => !item.readAt).length
  const visibleItems = useMemo(() => navigationItems.filter((item) => {
    const permission = moduleReadPermissions[item.id]
    return !permission || hasPermission(permission)
  }), [hasPermission])

  const refreshNotifications = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setNotificationsLoading(true)
      setNotificationsError(null)
    }
    try {
      const response = await api<{ data: ApiNotification[] }>('/notifications?limit=25')
      setNotifications(response.data.map((item) => ({
        id: item.id,
        title: item.title,
        detail: item.message,
        createdAt: item.created_at,
        readAt: item.read_at,
        link: item.link,
      })))
    } catch (caught) {
      setNotificationsError(caught instanceof Error ? caught.message : 'Unable to load notifications.')
    } finally {
      setNotificationsLoading(false)
    }
  }, [])

  useEffect(() => {
    void Promise.resolve().then(() => refreshNotifications(false))
  }, [refreshNotifications])

  const matches = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    if (!normalizedSearch) return []
    return visibleItems
      .filter((item) => item.label.toLowerCase().includes(normalizedSearch))
      .slice(0, 5)
  }, [search, visibleItems])

  const openMatch = (index: number) => {
    if (matches[index]) {
      navigate(matches[index].path)
      setSearch('')
      setActiveMatchIndex(-1)
    }
  }

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' && matches.length > 0) {
      event.preventDefault()
      setActiveMatchIndex((current) => (current + 1) % matches.length)
    } else if (event.key === 'ArrowUp' && matches.length > 0) {
      event.preventDefault()
      setActiveMatchIndex((current) => current <= 0 ? matches.length - 1 : current - 1)
    } else if (event.key === 'Escape') {
      setSearch('')
      setActiveMatchIndex(-1)
    } else if (event.key === 'Enter' && matches.length > 0) {
      event.preventDefault()
      openMatch(activeMatchIndex >= 0 ? activeMatchIndex : 0)
    }
  }

  const markNotificationRead = async (id: string) => {
    setNotificationsError(null)
    try {
      await api(`/notifications/${id}/read`, { method: 'POST' })
      setNotifications((current) => current.map((item) => (
        item.id === id ? { ...item, readAt: new Date().toISOString() } : item
      )))
    } catch (caught) {
      setNotificationsError(caught instanceof Error ? caught.message : 'Unable to update this notification.')
    }
  }

  const markAllNotificationsRead = async () => {
    const unread = notifications.filter((item) => !item.readAt)
    setNotificationsError(null)
    const results = await Promise.allSettled(
      unread.map((item) => api(`/notifications/${item.id}/read`, { method: 'POST' })),
    )
    if (results.some((result) => result.status === 'rejected')) {
      setNotificationsError('Some notifications could not be marked as read. Refresh and try again.')
      await refreshNotifications()
      return
    }
    const readAt = new Date().toISOString()
    setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? readAt })))
  }

  const handleSignOut = async () => {
    setActionError(null)
    try {
      await signOut()
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : 'Unable to sign out.')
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
          onChange={(value) => {
            setSearch(value)
            setActiveMatchIndex(-1)
          }}
          onSubmit={() => openMatch(activeMatchIndex >= 0 ? activeMatchIndex : 0)}
          onKeyDown={handleSearchKeyDown}
          placeholder="Search modules..."
          label="Search HSE modules"
          expanded={Boolean(search.trim())}
          suggestionsId="module-search-suggestions"
          activeDescendantId={activeMatchIndex >= 0 ? `module-search-option-${matches[activeMatchIndex]?.id}` : undefined}
        />
        {search.trim() && (
          <div className="search-suggestions" id="module-search-suggestions" role="listbox" aria-label="Matching modules">
            {matches.length > 0 ? matches.map((item, index) => {
              const Icon = item.icon
              return (
                <div
                  key={item.id}
                  id={`module-search-option-${item.id}`}
                  className={`search-suggestion ${activeMatchIndex === index ? 'is-active' : ''}`}
                  role="option"
                  aria-selected={activeMatchIndex === index}
                  onMouseEnter={() => setActiveMatchIndex(index)}
                  onClick={() => {
                    navigate(item.path)
                    setSearch('')
                    setActiveMatchIndex(-1)
                  }}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </div>
              )
            }) : (
              <div className="search-no-results" role="option" aria-selected="false"><Search size={15} /> No modules match “{search}”</div>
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
              <strong>HSEHUB workspace</strong>
              <span>Your available modules and actions are based on your assigned role. Dashboard figures are supplied by the authenticated API.</span>
              <button type="button" onClick={() => setHelpOpen(false)}>Got it</button>
            </div>
          )}
        </div>
        <div className="header-notification-wrap">
          <button
            type="button"
            className={`icon-button notification-trigger ${notificationsOpen ? 'is-selected' : ''}`}
            onClick={() => {
              setNotificationsOpen((isOpen) => !isOpen)
              setProfileOpen(false)
            }}
            aria-label={`Notifications, ${unreadCount} unread`}
            aria-expanded={notificationsOpen}
          >
            <Bell size={18} />
            {unreadCount > 0 && <span className="notification-count">{unreadCount}</span>}
          </button>
          {notificationsOpen && (
            <NotificationPanel
              notifications={notifications}
              loading={notificationsLoading}
              error={notificationsError}
              onMarkRead={(id) => void markNotificationRead(id)}
              onMarkAllRead={() => void markAllNotificationsRead()}
              onClose={() => setNotificationsOpen(false)}
            />
          )}
        </div>
        <div className="header-divider" />
        <div className="profile-menu-wrap">
          <button
            type="button"
            className="workspace-profile"
            aria-expanded={profileOpen}
            aria-label="Open account menu"
            onClick={() => {
              setProfileOpen((isOpen) => !isOpen)
              setNotificationsOpen(false)
              setHelpOpen(false)
            }}
          >
            <span className="profile-avatar">{user?.displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span>
            <span className="profile-copy">
              <strong>{user?.displayName}</strong>
              <small><ShieldCheck size={12} /> {user?.roleName ?? 'Workspace member'}</small>
            </span>
            <ChevronDown size={15} className="profile-chevron" />
          </button>
          {profileOpen && (
            <div className="profile-popover">
              <div className="profile-popover-user">
                <strong>{user?.displayName}</strong>
                <span>{user?.email}</span>
              </div>
              {actionError && <p className="inline-error" role="alert">{actionError}</p>}
              <button type="button" className="profile-sign-out" onClick={() => void handleSignOut()}>
                <LogOut size={15} /> Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

export default AppHeader
