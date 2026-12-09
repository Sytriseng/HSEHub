import type {
  CorrectiveAction,
  ExpiryRecord,
  RecentActivity,
} from '../../types/dashboard'

export const dashboardMetrics = [
  {
    label: 'Overall compliance',
    value: '92.4%',
    change: '+2.1%',
    context: 'vs. previous month',
    tone: 'teal',
  },
  {
    label: 'Valid records',
    value: '1,284',
    change: '86%',
    context: 'of tracked records',
    tone: 'green',
  },
  {
    label: 'Due soon',
    value: '38',
    change: 'Next 30 days',
    context: 'renewals & reviews',
    tone: 'amber',
  },
  {
    label: 'Overdue records',
    value: '12',
    change: 'Needs attention',
    context: 'across 5 categories',
    tone: 'red',
  },
] as const

export const safetyMetrics = [
  { label: 'Total incidents', value: '24', detail: 'Year to date', icon: 'incident' },
  { label: 'Near miss cases', value: '16', detail: 'Year to date', icon: 'nearMiss' },
  { label: 'Lost time injuries', value: '2', detail: 'Year to date', icon: 'injury' },
  { label: 'Man-hours worked', value: '428,650', detail: 'Year to date', icon: 'hours' },
  { label: 'LTIFR', value: '0.93', detail: 'Per million hours', icon: 'ltifr' },
  { label: 'TRIR', value: '2.80', detail: 'Per 200,000 hours', icon: 'trir' },
  { label: 'Days since last LTI', value: '47', detail: 'Current streak', icon: 'days' },
] as const

export const incidentTrend = [
  { month: 'Jan', incidents: 5, nearMiss: 3 },
  { month: 'Feb', incidents: 4, nearMiss: 4 },
  { month: 'Mar', incidents: 6, nearMiss: 3 },
  { month: 'Apr', incidents: 3, nearMiss: 5 },
  { month: 'May', incidents: 4, nearMiss: 4 },
  { month: 'Jun', incidents: 2, nearMiss: 6 },
  { month: 'Jul', incidents: 4, nearMiss: 5 },
  { month: 'Aug', incidents: 3, nearMiss: 4 },
  { month: 'Sep', incidents: 2, nearMiss: 6 },
  { month: 'Oct', incidents: 3, nearMiss: 5 },
  { month: 'Nov', incidents: 2, nearMiss: 4 },
  { month: 'Dec', incidents: 1, nearMiss: 3 },
]

export const complianceTrend = [
  { month: 'Jan', compliance: 84 },
  { month: 'Feb', compliance: 85 },
  { month: 'Mar', compliance: 83 },
  { month: 'Apr', compliance: 87 },
  { month: 'May', compliance: 86 },
  { month: 'Jun', compliance: 88 },
  { month: 'Jul', compliance: 89 },
  { month: 'Aug', compliance: 88 },
  { month: 'Sep', compliance: 91 },
  { month: 'Oct', compliance: 90 },
  { month: 'Nov', compliance: 92 },
  { month: 'Dec', compliance: 92 },
]

export const pillarCompliance = [
  { pillar: 'Health', value: 94, color: '#14a38b' },
  { pillar: 'Safety', value: 91, color: '#3284ce' },
  { pillar: 'Environment', value: 88, color: '#78a944' },
]

export const expiryRecords: ExpiryRecord[] = [
  {
    id: 'EXP-2408',
    record: 'Fire extinguisher inspection',
    reference: 'FIRE-INS-042',
    owner: 'Facilities team',
    dueDate: '12 Dec 2026',
    status: 'Due soon',
  },
  {
    id: 'EXP-2412',
    record: 'Forklift operator certificate',
    reference: 'TRN-CERT-118',
    owner: 'Operations',
    dueDate: '14 Dec 2026',
    status: 'Due soon',
  },
  {
    id: 'EXP-2415',
    record: 'Scheduled waste inventory',
    reference: 'ENV-SW-029',
    owner: 'Environment team',
    dueDate: '08 Dec 2026',
    status: 'Overdue',
  },
  {
    id: 'EXP-2421',
    record: 'Emergency response plan review',
    reference: 'ERP-REV-006',
    owner: 'HSE department',
    dueDate: '22 Dec 2026',
    status: 'Due soon',
  },
]

export const recentActivities: RecentActivity[] = [
  {
    id: 'ACT-01',
    title: 'Near miss report submitted',
    detail: 'Warehouse B · Reported by A. Rahman',
    time: '18 min ago',
    kind: 'incident',
  },
  {
    id: 'ACT-02',
    title: 'Risk assessment approved',
    detail: 'Hot work · Reviewed by HSE Manager',
    time: '1 hour ago',
    kind: 'document',
  },
  {
    id: 'ACT-03',
    title: 'Workplace inspection completed',
    detail: 'Production floor · 3 actions raised',
    time: '3 hours ago',
    kind: 'inspection',
  },
  {
    id: 'ACT-04',
    title: 'First aid refresher recorded',
    detail: 'Training room 2 · 12 participants',
    time: 'Yesterday',
    kind: 'training',
  },
]

export const correctiveActions: CorrectiveAction[] = [
  {
    id: 'CA-2026-084',
    title: 'Repair damaged machine guard',
    area: 'Production line 2',
    owner: 'Maintenance team',
    dueDate: '10 Dec 2026',
    priority: 'High',
  },
  {
    id: 'CA-2026-079',
    title: 'Update chemical storage labels',
    area: 'Chemical store',
    owner: 'S. Lim',
    dueDate: '13 Dec 2026',
    priority: 'Medium',
  },
  {
    id: 'CA-2026-071',
    title: 'Complete emergency exit signage',
    area: 'Warehouse B',
    owner: 'Facilities team',
    dueDate: '16 Dec 2026',
    priority: 'Medium',
  },
]
