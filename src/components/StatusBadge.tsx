type StatusBadgeProps = {
  status: string
}

function StatusBadge({ status }: StatusBadgeProps) {
  const normalized = status.trim().toLowerCase().replaceAll('_', ' ').replace(/\s+/g, ' ')
  const label = normalized.replace(/\b[a-z]/g, (letter) => letter.toUpperCase()) || 'Unknown'
  const successStatuses = ['approved', 'closed', 'completed', 'good', 'attended', 'replaced', 'valid']
  const pendingStatuses = ['open', 'in review', 'in progress', 'submitted', 'scheduled', 'registered', 'due']
  const dangerStatuses = ['cancelled', 'rejected', 'expired', 'overdue', 'absent', 'damaged', 'out of service']
  const tone = successStatuses.includes(normalized)
    ? 'success'
    : pendingStatuses.includes(normalized)
      ? 'pending'
      : dangerStatuses.includes(normalized)
        ? 'danger'
        : 'neutral'
  return <span className={`status-badge status-${tone}`}>{label}</span>
}

export default StatusBadge
