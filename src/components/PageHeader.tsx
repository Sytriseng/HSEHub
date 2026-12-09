import type { ReactNode } from 'react'
import Breadcrumbs from './Breadcrumbs'

type PageHeaderProps = {
  title: string
  description: string
  eyebrow?: string
  action?: ReactNode
}

function PageHeader({ title, description, eyebrow, action }: PageHeaderProps) {
  return (
    <div className="page-header">
      <div>
        <Breadcrumbs current={title} />
        {eyebrow && <div className="page-eyebrow">{eyebrow}</div>}
        <div className="page-heading-row">
          <div>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          {action && <div className="page-header-action">{action}</div>}
        </div>
      </div>
    </div>
  )
}

export default PageHeader
