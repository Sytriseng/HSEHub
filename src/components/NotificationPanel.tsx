import { Check, CircleDot, X } from 'lucide-react'

export type NotificationItem = {
  id: string
  title: string
  detail: string
  time: string
}

type NotificationPanelProps = {
  notifications: NotificationItem[]
  onDismiss: (id: string) => void
  onMarkAllRead: () => void
  onClose: () => void
}

function NotificationPanel({
  notifications,
  onDismiss,
  onMarkAllRead,
  onClose,
}: NotificationPanelProps) {
  return (
    <section className="notification-panel" aria-label="Notifications">
      <div className="notification-heading">
        <div>
          <h2>Notifications</h2>
          <span>{notifications.length} unread</span>
        </div>
        <button className="icon-button subtle-icon-button" type="button" onClick={onClose} aria-label="Close notifications">
          <X size={17} />
        </button>
      </div>
      {notifications.length > 0 ? (
        <>
          <div className="notification-list">
            {notifications.map((notification) => (
              <article className="notification-item" key={notification.id}>
                <span className="notification-dot"><CircleDot size={16} /></span>
                <div>
                  <strong>{notification.title}</strong>
                  <p>{notification.detail}</p>
                  <small>{notification.time}</small>
                </div>
                <button
                  type="button"
                  className="notification-dismiss"
                  aria-label={`Dismiss ${notification.title}`}
                  onClick={() => onDismiss(notification.id)}
                >
                  <X size={14} />
                </button>
              </article>
            ))}
          </div>
          <button type="button" className="notification-mark-read" onClick={onMarkAllRead}>
            <Check size={14} />
            Mark all as read
          </button>
        </>
      ) : (
        <div className="notification-empty">
          <span className="empty-icon"><Check size={18} /></span>
          <strong>You're all caught up</strong>
          <span>New updates will appear here.</span>
        </div>
      )}
      <div className="notification-demo-note">Sample notifications · Demo data</div>
    </section>
  )
}

export default NotificationPanel
