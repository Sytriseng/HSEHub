import { Bell, Check, CircleDot, X } from 'lucide-react'
import { Link } from 'react-router-dom'

export type NotificationItem = {
  id: string
  title: string
  detail: string
  createdAt: string
  readAt: string | null
  link: string | null
}

function formatCreatedAt(value: string) {
  const timestamp = Date.parse(value)
  return Number.isFinite(timestamp) ? new Date(timestamp).toLocaleString() : 'Date unavailable'
}

type NotificationPanelProps = {
  notifications: NotificationItem[]
  loading: boolean
  error: string | null
  onMarkRead: (id: string) => void
  onMarkAllRead: () => void
  onClose: () => void
}

function NotificationPanel({
  notifications,
  loading,
  error,
  onMarkRead,
  onMarkAllRead,
  onClose,
}: NotificationPanelProps) {
  const unreadCount = notifications.filter((notification) => !notification.readAt).length

  return (
    <section className="notification-panel" aria-label="Notifications" aria-live="polite">
      <div className="notification-heading">
        <div>
          <h2>Notifications</h2>
          <span>{unreadCount} unread</span>
        </div>
        <button className="icon-button subtle-icon-button" type="button" onClick={onClose} aria-label="Close notifications">
          <X size={17} />
        </button>
      </div>
      {error && <p className="inline-error notification-error" role="alert">{error}</p>}
      {loading ? (
        <div className="notification-empty"><span className="empty-icon"><Bell size={18} /></span><strong>Loading updates</strong><span>Checking your notifications.</span></div>
      ) : notifications.length > 0 ? (
        <>
          <div className="notification-list">
            {notifications.map((notification) => (
              <article className={`notification-item ${notification.readAt ? 'is-read' : ''}`} key={notification.id}>
                <span className="notification-dot"><CircleDot size={16} /></span>
                <div>
                  {notification.link && notification.link.startsWith('/') && !notification.link.startsWith('//')
                    ? <Link className="notification-title" to={notification.link} onClick={onClose}>{notification.title}</Link>
                    : <strong>{notification.title}</strong>}
                  <p>{notification.detail}</p>
                  <small><time dateTime={notification.createdAt}>{formatCreatedAt(notification.createdAt)}</time></small>
                </div>
                {!notification.readAt && (
                  <button type="button" className="notification-dismiss" aria-label={`Mark ${notification.title} as read`} onClick={() => onMarkRead(notification.id)}>
                    <Check size={14} />
                  </button>
                )}
              </article>
            ))}
          </div>
          <button type="button" className="notification-mark-read" onClick={onMarkAllRead} disabled={unreadCount === 0}>
            <Check size={14} />
            Mark all as read
          </button>
        </>
      ) : (
        <div className="notification-empty">
          <span className="empty-icon"><Check size={18} /></span>
          <strong>You're all caught up</strong>
          <span>No new updates are available.</span>
        </div>
      )}
    </section>
  )
}

export default NotificationPanel
