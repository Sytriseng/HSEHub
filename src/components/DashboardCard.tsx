import type { LucideIcon } from 'lucide-react'

type DashboardCardProps = {
  label: string
  value: string
  detail: string
  icon: LucideIcon
  tone?: string
  className?: string
}

function DashboardCard({
  label,
  value,
  detail,
  icon: Icon,
  tone = 'teal',
  className = '',
}: DashboardCardProps) {
  return (
    <article className={`dashboard-card ${className}`}>
      <div className={`metric-icon metric-icon-${tone}`}>
        <Icon size={17} strokeWidth={2} aria-hidden="true" />
      </div>
      <div className="metric-copy">
        <span className="metric-label">{label}</span>
        <div className="metric-value">{value}</div>
        <span className="metric-detail">{detail}</span>
      </div>
    </article>
  )
}

export default DashboardCard
