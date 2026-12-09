import {
  Activity,
  Archive,
  BellRing,
  BookOpenCheck,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardCheck,
  ClipboardList,
  FileCheck2,
  FileText,
  Flame,
  FlaskConical,
  Gauge,
  HardHat,
  HeartPulse,
  LayoutDashboard,
  LifeBuoy,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  UsersRound,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

export type NavigationItem = {
  id: string
  label: string
  path: string
  icon: LucideIcon
  section: 'Workspace' | 'HSE operations' | 'System'
  description: string
}

export const navigationItems: NavigationItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard & KPI Summary',
    path: '/',
    icon: LayoutDashboard,
    section: 'Workspace',
    description: 'Review organization-wide HSE performance and priority items.',
  },
  {
    id: 'calendar',
    label: 'HSE Calendar',
    path: '/modules/calendar',
    icon: CalendarDays,
    section: 'Workspace',
    description: 'Plan audits, inspections, training, and compliance milestones.',
  },
  {
    id: 'documents',
    label: 'Document Management',
    path: '/modules/documents',
    icon: FileText,
    section: 'Workspace',
    description: 'Manage controlled HSE documents, revisions, and approvals.',
  },
  {
    id: 'fire-safety',
    label: 'Fire Safety & Emergency Management',
    path: '/modules/fire-safety',
    icon: Flame,
    section: 'HSE operations',
    description: 'Coordinate emergency plans, fire systems, and drills.',
  },
  {
    id: 'inspections',
    label: 'Workplace Inspection & OSHWA Audit',
    path: '/modules/inspections',
    icon: ClipboardCheck,
    section: 'HSE operations',
    description: 'Schedule workplace inspections and OSHWA audit activities.',
  },
  {
    id: 'chemical',
    label: 'Chemical Management & eSWIS',
    path: '/modules/chemical',
    icon: FlaskConical,
    section: 'HSE operations',
    description: 'Maintain chemical inventories, SDS records, and eSWIS workflows.',
  },
  {
    id: 'risk',
    label: 'Safety Monitoring & Risk Assessment',
    path: '/modules/risk',
    icon: ShieldAlert,
    section: 'HSE operations',
    description: 'Assess workplace risks and monitor safety controls.',
  },
  {
    id: 'machinery',
    label: 'Machinery & CF Records',
    path: '/modules/machinery',
    icon: Wrench,
    section: 'HSE operations',
    description: 'Track machinery, certificates, maintenance, and inspections.',
  },
  {
    id: 'training',
    label: 'Training & Competency Management',
    path: '/modules/training',
    icon: BookOpenCheck,
    section: 'HSE operations',
    description: 'Plan required training and monitor competency records.',
  },
  {
    id: 'organisation',
    label: 'HSE Organisation & OSH Committee',
    path: '/modules/organisation',
    icon: UsersRound,
    section: 'HSE operations',
    description: 'Manage HSE responsibilities, representatives, and committee work.',
  },
  {
    id: 'permits',
    label: 'Permit to Work & Contractors',
    path: '/modules/permits',
    icon: FileCheck2,
    section: 'HSE operations',
    description: 'Coordinate contractor safety and permit-to-work processes.',
  },
  {
    id: 'ppe',
    label: 'PPE Management',
    path: '/modules/ppe',
    icon: HardHat,
    section: 'HSE operations',
    description: 'Manage personal protective equipment needs and issuance.',
  },
  {
    id: 'incidents',
    label: 'Incident & Accident Management',
    path: '/modules/incidents',
    icon: Activity,
    section: 'HSE operations',
    description: 'Record incidents, investigate causes, and track follow-up actions.',
  },
  {
    id: 'health',
    label: 'Occupational Health & Industrial Hygiene',
    path: '/modules/health',
    icon: HeartPulse,
    section: 'HSE operations',
    description: 'Coordinate occupational health programs and exposure monitoring.',
  },
  {
    id: 'compliance',
    label: 'Legal Compliance & ISO Management',
    path: '/modules/compliance',
    icon: ShieldCheck,
    section: 'HSE operations',
    description: 'Monitor legal obligations, management systems, and certifications.',
  },
  {
    id: 'reports',
    label: 'Reports & Analytics',
    path: '/modules/reports',
    icon: ChartNoAxesCombined,
    section: 'System',
    description: 'Build management reports and explore HSE trends.',
  },
  {
    id: 'continuity',
    label: 'Backup & Business Continuity',
    path: '/modules/continuity',
    icon: Archive,
    section: 'System',
    description: 'Plan information resilience and business continuity arrangements.',
  },
  {
    id: 'administration',
    label: 'System Administration',
    path: '/modules/administration',
    icon: Settings2,
    section: 'System',
    description: 'Configure organization settings, roles, and system preferences.',
  },
]

export const navigationSections = [
  'Workspace',
  'HSE operations',
  'System',
] as const

export const notificationIcon = BellRing
export const recordsIcon = ClipboardList
export const gaugeIcon = Gauge
export const supportIcon = LifeBuoy
