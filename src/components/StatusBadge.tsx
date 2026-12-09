import type { RecordStatus } from '../types/dashboard'

type StatusBadgeProps = {
  status: RecordStatus
}

function StatusBadge({ status }: StatusBadgeProps) {
  const className = status.toLowerCase().replaceAll(' ', '-')
  return <span className={`status-badge status-${className}`}>{status}</span>
}

export default StatusBadge
