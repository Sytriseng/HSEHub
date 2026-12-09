import { ArrowLeft, CircleHelp } from 'lucide-react'
import { Link } from 'react-router-dom'

function NotFoundPage() {
  return (
    <div className="not-found-page">
      <span className="not-found-icon"><CircleHelp size={27} /></span>
      <span className="page-eyebrow">404 · PAGE NOT FOUND</span>
      <h1>We couldn't find that page</h1>
      <p>The destination may have moved or may not be available in this Phase 1 foundation.</p>
      <Link to="/" className="button button-primary"><ArrowLeft size={15} /> Back to dashboard</Link>
    </div>
  )
}

export default NotFoundPage
