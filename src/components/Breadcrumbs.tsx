import { ChevronRight, Home } from 'lucide-react'
import { Link } from 'react-router-dom'

type BreadcrumbsProps = {
  current: string
}

function Breadcrumbs({ current }: BreadcrumbsProps) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <Link to="/" aria-label="Dashboard">
        <Home size={14} aria-hidden="true" />
        <span>Workspace</span>
      </Link>
      <ChevronRight size={13} aria-hidden="true" />
      <span className="breadcrumbs-current" aria-current="page">{current}</span>
    </nav>
  )
}

export default Breadcrumbs
