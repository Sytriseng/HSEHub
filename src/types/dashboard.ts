export type RecordStatus = 'Valid' | 'Due soon' | 'Overdue' | 'In progress'

export type ExpiryRecord = {
  id: string
  record: string
  reference: string
  owner: string
  dueDate: string
  status: RecordStatus
}

export type CorrectiveAction = {
  id: string
  title: string
  area: string
  owner: string
  dueDate: string
  priority: 'High' | 'Medium' | 'Low'
}

export type RecentActivity = {
  id: string
  title: string
  detail: string
  time: string
  kind: 'incident' | 'document' | 'inspection' | 'training'
}
