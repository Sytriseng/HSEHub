import { useCallback, useEffect, useState, type ReactNode } from 'react'
import {
  Activity,
  AlertTriangle,
  CalendarCheck2,
  ClipboardCheck,
  Clock3,
  RefreshCw,
  ShieldAlert,
  UsersRound,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { moduleReadPermissions } from '../config/moduleFields'
import { useAuth } from '../context/useAuth'
import { api } from '../services/api'

type Summary = {
  majorIncidents: number | null
  majorIncidentStatus: 'PENDING_DEFINITION'
  totalIncidents: number
  nearMisses: number
  trif: number | null
  statutoryCompliance: number | null
  trainingCompliance: number | null
  legalCompliance: number | null
  inspectionCompliance: number | null
  planImplementation: number | null
  plannedHseActivities: number
  completedHseActivities: number
  openCorrectiveActions: number
  overdueActions: number
  totalManhours: number
  totalWorkingDays: number
  averageManpower: number | null
  lostWorkdays: number
}

type DashboardData = {
  source: 'LIVE_DATABASE' | 'DEMONSTRATION_DATA'
  demo: boolean
  year: number
  month: number
  reportingDate: string
  summary: Summary
  incidentCounts: {
    lti: number
    mtc: number
    fatalities: number
    firstAidCases: number
    nearMisses: number
    occupationalIllnesses: number
    fireExplosions: number
    spills: number
    propertyDamage: number
    environmentalCases: number
  }
  incidentTrend: Array<{ month: string; lti: number; mtc: number; fatalities: number; nearMisses: number }>
  incidentClassification: Array<{ category: string; count: number }>
  planTrend: Array<{
    month: string
    planned: number
    completed: number | null
    plannedCumulative: number | null
    actualCumulative: number | null
  }>
  statutoryExpiry: { valid: number; upcoming: number; urgent: number; expired: number }
  trainingByCategory: Array<{ category: string; done: number }>
  inspectionByType: Array<{ inspectionType: string; completed: number; planned: number }>
  legalCompliance: { compliant: number; nonCompliant: number; notApplicable: number }
  fireExtinguishers: Array<{ equipmentType: string; total: number; expired: number; urgent: number; upcoming: number }>
}

type Activity = { action: string; entity_type: string; entity_id: string; created_at: string }

const translations = {
  en: {
    title: 'HSE compliance & performance',
    description: 'A database-driven view of HSE performance, compliance, and planned work.',
    refresh: 'Refresh',
    actual: 'Actual records',
    demo: 'Demonstration data',
    actualNote: 'Only records tagged as actual are included. Missing records do not verify zero incidents.',
    demoNote: 'Synthetic records are isolated from actual metrics and clearly marked for demonstration.',
    year: 'Year',
    month: 'Reporting month',
    sourceChecking: 'Loading database metrics',
    live: 'Live database data',
    demoSource: 'Demonstration dataset',
    pending: 'Pending',
    pendingDetail: 'Awaiting the approved company definition',
    majorIncidents: 'Major incidents',
    targetZero: 'Target: 0',
    trif: 'TRIF per 1M man-hours',
    statutory: 'Statutory & certification',
    training: 'Training & awareness',
    legal: 'Legal compliance',
    inspections: 'Inspection compliance',
    plan: 'HSE plan implementation',
    openActions: 'Open actions',
    overdueActions: 'Overdue actions',
    kpiError: 'Dashboard data could not be loaded. No substitute figures are shown.',
    retry: 'Try again',
    incidentsTitle: 'Incident trend',
    planTitle: 'HSE plan implementation',
    classificationTitle: 'Incident classification',
    expiryTitle: 'Certificate expiry status',
    trainingTitle: 'Training completed by category',
    inspectionTitle: 'Inspection completion',
    legalTitle: 'Legal compliance status',
    workforceTitle: 'Workforce performance (YTD)',
    manhours: 'Total man-hours',
    workdays: 'Working days',
    manpower: 'Average manpower',
    valid: 'Valid',
    upcoming: 'Upcoming (31–90 days)',
    urgent: 'Urgent (≤30 days)',
    expired: 'Expired',
    completed: 'Completed',
    planned: 'Planned',
    actualProgress: 'Actual cumulative',
    plannedProgress: 'Plan cumulative',
    noRecords: 'No records for this period and dataset.',
    noCategory: 'No classifications recorded.',
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    workspaceTitle: 'Workspaces',
    workspaceDescription: 'Open a module to review records and take action.',
    recentActivity: 'Recent activity',
    recentDescription: 'Latest events available to your role.',
    noActivity: 'No activity recorded',
    activityRestricted: 'Activity access is restricted',
    activityError: 'Activity history could not be loaded.',
    demoPending: 'The demo dataset has no records yet. Run the explicitly confirmed demo seed command in the target database.',
  },
  zh: {
    title: 'HSE 合规与绩效',
    description: '基于数据库的 HSE 绩效、合规情况与计划工作概览。',
    refresh: '刷新',
    actual: '实际记录',
    demo: '演示数据',
    actualNote: '仅统计标记为实际的数据记录；缺少记录不代表已核实零事故。',
    demoNote: '合成演示记录与实际指标隔离，并明确标识。',
    year: '年份',
    month: '报告月份',
    sourceChecking: '正在加载数据库指标',
    live: '实时数据库数据',
    demoSource: '演示数据集',
    pending: '待确认',
    pendingDetail: '等待公司批准的定义',
    majorIncidents: '重大事故',
    targetZero: '目标：0',
    trif: '每百万工时可记录事故率',
    statutory: '法定与认证合规',
    training: '培训与安全意识',
    legal: '法律合规',
    inspections: '检查合规',
    plan: 'HSE 计划实施',
    openActions: '未完成行动',
    overdueActions: '逾期行动',
    kpiError: '无法加载仪表板数据。不会显示替代数字。',
    retry: '重试',
    incidentsTitle: '事故趋势',
    planTitle: 'HSE 计划实施',
    classificationTitle: '事故分类',
    expiryTitle: '证书到期状态',
    trainingTitle: '按类别完成的培训',
    inspectionTitle: '检查完成情况',
    legalTitle: '法律合规状态',
    workforceTitle: '人员绩效（年初至今）',
    manhours: '总工时',
    workdays: '工作日',
    manpower: '平均员工人数',
    valid: '有效',
    upcoming: '即将到期（31–90 天）',
    urgent: '紧急（≤30 天）',
    expired: '已过期',
    completed: '已完成',
    planned: '计划',
    actualProgress: '实际累计',
    plannedProgress: '计划累计',
    noRecords: '此期间和数据集中没有记录。',
    noCategory: '没有已记录的分类。',
    months: ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'],
    workspaceTitle: '工作区',
    workspaceDescription: '打开模块以查看记录并采取行动。',
    recentActivity: '最近活动',
    recentDescription: '当前角色可查看的最新事件。',
    noActivity: '暂无活动记录',
    activityRestricted: '活动访问受限',
    activityError: '无法加载活动记录。',
    demoPending: '演示数据集中暂无记录。请在目标数据库中运行明确确认的演示数据种子命令。',
  },
} as const

const chartColors = ['#137b68', '#3e8ec4', '#d4584c', '#d9a441', '#7a64b5', '#55a88c', '#c17949', '#7c8e8a', '#bd6b8c', '#9d9b48']
const initialDashboardDate = new Date()

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value))
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isDashboardData(value: unknown): value is DashboardData {
  if (!isRecord(value) || !isRecord(value.summary)) return false
  const summary = value.summary
  const summaryNumbers = [
    'totalIncidents', 'nearMisses', 'plannedHseActivities', 'completedHseActivities',
    'openCorrectiveActions', 'overdueActions', 'totalManhours', 'totalWorkingDays', 'lostWorkdays',
  ]
  const summaryValid = summaryNumbers.every((key) => isFiniteNumber(summary[key]))
    && isNullableNumber(summary.majorIncidents)
    && summary.majorIncidentStatus === 'PENDING_DEFINITION'
    && isNullableNumber(summary.averageManpower)
    && [
      summary.trif,
      summary.statutoryCompliance,
      summary.trainingCompliance,
      summary.legalCompliance,
      summary.inspectionCompliance,
      summary.planImplementation,
    ].every(isNullableNumber)
  const countsValid = (collection: unknown, requiredKeys: string[]) =>
    Array.isArray(collection) && collection.every((entry) => (
      isRecord(entry)
      && requiredKeys.every((key) => (
        typeof entry[key] === 'string' || isFiniteNumber(entry[key]) || isNullableNumber(entry[key])
      ))
    ))
  return (value.source === 'LIVE_DATABASE' || value.source === 'DEMONSTRATION_DATA')
    && typeof value.demo === 'boolean'
    && value.demo === (value.source === 'DEMONSTRATION_DATA')
    && isFiniteNumber(value.year)
    && isFiniteNumber(value.month)
    && typeof value.reportingDate === 'string'
    && summaryValid
    && isRecord(value.incidentCounts)
    && Object.values(value.incidentCounts).every(isFiniteNumber)
    && countsValid(value.incidentTrend, ['month', 'lti', 'mtc', 'fatalities', 'nearMisses'])
    && countsValid(value.incidentClassification, ['category', 'count'])
    && countsValid(value.planTrend, ['month', 'planned', 'completed', 'plannedCumulative', 'actualCumulative'])
    && isRecord(value.statutoryExpiry)
    && Object.values(value.statutoryExpiry).every(isFiniteNumber)
    && countsValid(value.trainingByCategory, ['category', 'done'])
    && countsValid(value.inspectionByType, ['inspectionType', 'completed', 'planned'])
    && isRecord(value.legalCompliance)
    && Object.values(value.legalCompliance).every(isFiniteNumber)
    && countsValid(value.fireExtinguishers, ['equipmentType', 'total', 'expired', 'urgent', 'upcoming'])
}

function formatPercent(value: number | null) {
  return value === null ? '—' : `${value.toFixed(1)}%`
}

function formatTrif(value: number | null) {
  return value === null ? '—' : value.toFixed(2)
}

function formatRelativeTime(value: string) {
  const timestamp = Date.parse(value)
  if (!Number.isFinite(timestamp)) return 'Time unavailable'
  const elapsedMinutes = Math.round((timestamp - Date.now()) / 60_000)
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  if (Math.abs(elapsedMinutes) < 60) return formatter.format(elapsedMinutes, 'minute')
  const elapsedHours = Math.round(elapsedMinutes / 60)
  if (Math.abs(elapsedHours) < 24) return formatter.format(elapsedHours, 'hour')
  return formatter.format(Math.round(elapsedHours / 24), 'day')
}

function DashboardPage() {
  const { hasPermission } = useAuth()
  const copy = translations
  const [language, setLanguage] = useState<'en' | 'zh'>('en')
  const text = copy[language]
  const canReadDashboard = hasPermission('dashboard.read')
  const [dataSet, setDataSet] = useState<'actual' | 'demo'>('actual')
  const [year, setYear] = useState(initialDashboardDate.getFullYear())
  const [month, setMonth] = useState(initialDashboardDate.getMonth() + 1)
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [activities, setActivities] = useState<Activity[]>([])
  const [activityError, setActivityError] = useState<string | null>(null)
  const [activityLoading, setActivityLoading] = useState(true)

  const refreshActivity = useCallback(async () => {
    if (!hasPermission('audit.read')) return
    setActivityLoading(true)
    try {
      const response = await api<{ data: Activity[] }>('/dashboard/activity?limit=6')
      setActivities(response.data)
      setActivityError(null)
    } catch (caught) {
      setActivityError(caught instanceof Error ? caught.message : text.activityError)
    } finally {
      setActivityLoading(false)
    }
  }, [hasPermission, text.activityError])

  const refresh = useCallback(async () => {
    if (!canReadDashboard) return
    setLoading(true)
    setError(null)
    const params = new URLSearchParams({
      year: String(year),
      month: String(month),
      dataset: dataSet,
    })
    try {
      const response = await api<unknown>(`/dashboard/kpis?${params.toString()}`)
      if (!isRecord(response) || response.success !== true || !isDashboardData(response.data)) {
        throw new Error('The API returned an unexpected dashboard response.')
      }
      setData(response.data)
      setLastUpdated(new Date())
    } catch (caught) {
      setData(null)
      setError(caught instanceof Error ? caught.message : text.kpiError)
    } finally {
      setLoading(false)
    }
    await refreshActivity()
  }, [canReadDashboard, dataSet, month, refreshActivity, text.kpiError, year])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const dashboardError = canReadDashboard ? error : 'Your role does not include permission to view dashboard metrics.'
  const cards = data ? [
    { label: text.majorIncidents, value: text.pending, detail: text.pendingDetail, icon: ShieldAlert, tone: 'red' },
    { label: text.trif, value: formatTrif(data.summary.trif), detail: 'Incidents per 1,000,000 man-hours', icon: Activity, tone: 'blue' },
    { label: text.statutory, value: formatPercent(data.summary.statutoryCompliance), detail: 'Valid statutory records', icon: ClipboardCheck, tone: 'green' },
    { label: text.training, value: formatPercent(data.summary.trainingCompliance), detail: 'Completed / planned awareness activities', icon: UsersRound, tone: 'teal' },
    { label: text.legal, value: formatPercent(data.summary.legalCompliance), detail: 'Compliant / applicable obligations', icon: ShieldAlert, tone: 'green' },
    { label: text.inspections, value: formatPercent(data.summary.inspectionCompliance), detail: 'Completed / planned inspections', icon: CalendarCheck2, tone: 'teal' },
    { label: text.plan, value: formatPercent(data.summary.planImplementation), detail: 'Completed / annual planned activities', icon: Clock3, tone: 'amber' },
  ] : []

  const workspaceLinks = [
    { id: 'incidents', path: '/modules/incidents', label: 'Incident management', detail: 'Reports, investigations and follow-up', icon: ShieldAlert, tone: 'red' },
    { id: 'inspections', path: '/modules/inspections', label: 'Inspections', detail: 'Schedules, findings and actions', icon: ClipboardCheck, tone: 'blue' },
    { id: 'training', path: '/modules/training', label: 'Training & competency', detail: 'Attendance and renewal records', icon: UsersRound, tone: 'teal' },
    { id: 'hse-plan', path: '/modules/hse-plan', label: 'HSE plan & awareness', detail: 'Planned programs and completion', icon: CalendarCheck2, tone: 'amber' },
  ].filter((item) => {
    const permission = moduleReadPermissions[item.id]
    return permission && hasPermission(permission)
  })

  const noDashboardRecords = data !== null
    && data.summary.totalIncidents === 0
    && data.summary.totalManhours === 0
    && data.summary.plannedHseActivities === 0
    && data.summary.legalCompliance === null
    && data.trainingByCategory.length === 0
    && data.inspectionByType.length === 0
    && data.statutoryExpiry.valid === 0
    && data.statutoryExpiry.upcoming === 0
    && data.statutoryExpiry.urgent === 0
    && data.statutoryExpiry.expired === 0

  return (
    <div className="dashboard-page hse-dashboard">
      <PageHeader
        eyebrow={`${text.months[month - 1]} ${year}`}
        title={text.title}
        description={text.description}
        action={
          <div className="dashboard-header-actions">
            <div className="language-toggle" role="group" aria-label="Dashboard language">
              <button type="button" className={language === 'en' ? 'is-selected' : ''} aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
              <button type="button" className={language === 'zh' ? 'is-selected' : ''} aria-pressed={language === 'zh'} onClick={() => setLanguage('zh')}>中文</button>
            </div>
            <button type="button" className="button button-secondary" onClick={() => void refresh()} disabled={loading || !canReadDashboard}>
              <RefreshCw size={15} className={loading ? 'is-spinning' : undefined} />
              <span>{text.refresh}</span>
            </button>
          </div>
        }
      />

      <section className="dashboard-controls panel" aria-label="Dashboard filters">
        <div className="dashboard-filter-group">
          <label className="filter-control">
            <span>{text.year}</span>
            <select value={year} onChange={(event) => setYear(Number(event.target.value))}>
              {Array.from({ length: 6 }, (_, index) => initialDashboardDate.getFullYear() - index).map((optionYear) => (
                <option key={optionYear} value={optionYear}>{optionYear}</option>
              ))}
            </select>
          </label>
          <label className="filter-control">
            <span>{text.month}</span>
            <select value={month} onChange={(event) => setMonth(Number(event.target.value))}>
              {text.months.map((monthName, index) => <option value={index + 1} key={monthName}>{monthName}</option>)}
            </select>
          </label>
          <div className="dataset-toggle" role="group" aria-label="Select dashboard dataset">
            <button type="button" className={dataSet === 'actual' ? 'is-selected' : ''} aria-pressed={dataSet === 'actual'} onClick={() => setDataSet('actual')}>{text.actual}</button>
            <button type="button" className={dataSet === 'demo' ? 'is-selected' : ''} aria-pressed={dataSet === 'demo'} onClick={() => setDataSet('demo')}>{text.demo}</button>
          </div>
        </div>
        {lastUpdated && !loading && <time dateTime={lastUpdated.toISOString()}>Updated {lastUpdated.toLocaleTimeString()}</time>}
      </section>

      <div className={`connection-banner ${dashboardError ? 'connection-banner-error' : dataSet === 'demo' ? 'connection-banner-demo' : ''}`} role={dashboardError ? 'alert' : 'status'} aria-live="polite">
        <span className="connection-indicator" />
        <div>
          <strong>{loading ? text.sourceChecking : dashboardError ? 'Data unavailable' : dataSet === 'demo' ? text.demoSource : text.live}</strong>
          <span>{loading ? 'Loading the selected HSE reporting period.' : dashboardError ?? (dataSet === 'demo' ? text.demoNote : text.actualNote)}</span>
        </div>
      </div>

      {dashboardError ? (
        <section className="dashboard-error panel" role="alert">
          <div className="dashboard-error-icon"><ShieldAlert size={20} /></div>
          <div>
            <h2>{text.kpiError}</h2>
            <p>{dashboardError}</p>
            <button type="button" className="button button-primary" onClick={() => void refresh()} disabled={loading || !canReadDashboard}>
              <RefreshCw size={15} /> {text.retry}
            </button>
          </div>
        </section>
      ) : loading && !data ? (
        <section className="overview-grid" aria-busy="true">
          {Array.from({ length: 7 }, (_, index) => (
            <article className="overview-card" key={`loading-${index}`} aria-hidden="true">
              <div className="overview-card-top"><span>Loading KPI</span><span className="overview-icon" /></div>
              <strong><span className="metric-skeleton" /></strong>
              <div className="overview-card-footer">Fetching records</div>
            </article>
          ))}
        </section>
      ) : data ? (
        <>
          {data.demo && <div className="demo-watermark" role="note">DEMONSTRATION DATA — NOT VERIFIED COMPANY PERFORMANCE</div>}
          <section className="overview-grid hse-kpi-grid" aria-label="HSE performance indicators" aria-busy={loading}>
            {cards.map(({ label, value, detail, icon: Icon, tone }) => (
              <article className={`overview-card overview-${tone}`} key={label}>
                <div className="overview-card-top">
                  <span>{label}</span>
                  <span className="overview-icon"><Icon size={18} aria-hidden="true" /></span>
                </div>
                <strong>{value}</strong>
                <div className="overview-card-footer">{detail}</div>
              </article>
            ))}
          </section>

          {noDashboardRecords && (
            <div className="dashboard-empty-note" role="status">
              <AlertTriangle size={17} />
              <span>{data.demo ? text.demoPending : text.noRecords}</span>
            </div>
          )}

          <section className="hse-chart-grid" aria-label="HSE trends and classifications">
            <article className="panel hse-chart-panel">
              <div className="panel-heading"><div><h2>{text.incidentsTitle} ({year})</h2><p>Recorded cases by month; unreported periods are not verified.</p></div></div>
              {data.incidentTrend.length ? (
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={data.incidentTrend} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e8eeea" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="lti" name="LTI" stroke="#d4584c" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="mtc" name="MTC" stroke="#d9a441" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="nearMisses" name="Near miss" stroke="#3e8ec4" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              ) : <div className="chart-empty">{text.noRecords}</div>}
            </article>

            <article className="panel hse-chart-panel">
              <div className="panel-heading"><div><h2>{text.planTitle}</h2><p>{text.actualProgress} compared with the annual plan.</p></div></div>
              {data.planTrend.some((point) => point.planned > 0) ? (
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={data.planTrend} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e8eeea" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(value) => value === null ? '—' : `${Number(value).toFixed(1)}%`} />
                    <Legend />
                    <Line type="monotone" dataKey="plannedCumulative" name={text.plannedProgress} stroke="#d9a441" strokeWidth={2} dot={false} connectNulls />
                    <Line type="monotone" dataKey="actualCumulative" name={text.actualProgress} stroke="#137b68" strokeWidth={2} dot={false} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              ) : <div className="chart-empty">{text.noRecords}</div>}
            </article>

            <article className="panel hse-chart-panel">
              <div className="panel-heading"><div><h2>{text.classificationTitle}</h2><p>Incident categories recorded in the selected year-to-date period.</p></div></div>
              {data.incidentClassification.some((entry) => entry.count > 0) ? (
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie data={data.incidentClassification.filter((entry) => entry.count > 0)} dataKey="count" nameKey="category" innerRadius={55} outerRadius={90} paddingAngle={2}>
                      {data.incidentClassification.filter((entry) => entry.count > 0).map((entry, index) => (
                        <Cell key={entry.category} fill={chartColors[index % chartColors.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : <div className="chart-empty">{text.noCategory}</div>}
            </article>
          </section>

          <section className="hse-summary-grid" aria-label="HSE summaries">
            <SummaryPanel title={text.expiryTitle} empty={text.noRecords}>
              <SummaryLine label={text.valid} value={data.statutoryExpiry.valid} tone="green" />
              <SummaryLine label={text.upcoming} value={data.statutoryExpiry.upcoming} tone="amber" />
              <SummaryLine label={text.urgent} value={data.statutoryExpiry.urgent} tone="red" />
              <SummaryLine label={text.expired} value={data.statutoryExpiry.expired} tone="red" />
            </SummaryPanel>

            <SummaryPanel title={text.trainingTitle} empty={text.noRecords}>
              {data.trainingByCategory.length ? (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={data.trainingByCategory} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e8eeea" />
                    <XAxis dataKey="category" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="done" name={text.completed} fill="#137b68" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : null}
            </SummaryPanel>

            <SummaryPanel title={text.inspectionTitle} empty={text.noRecords}>
              {data.inspectionByType.length ? data.inspectionByType.map((item) => (
                <div className="inspection-summary-line" key={item.inspectionType}>
                  <span>{item.inspectionType}</span>
                  <strong>{item.completed} / {item.planned}</strong>
                </div>
              )) : null}
            </SummaryPanel>

            <SummaryPanel title={text.legalTitle} empty={text.noRecords}>
              <SummaryLine label={text.completed} value={data.legalCompliance.compliant} tone="green" />
              <SummaryLine label="Non-compliant" value={data.legalCompliance.nonCompliant} tone="red" />
              <SummaryLine label="N/A" value={data.legalCompliance.notApplicable} tone="muted" />
            </SummaryPanel>

            <article className="panel hse-workforce-panel">
              <div className="panel-heading"><div><h2>{text.workforceTitle}</h2><p>{text.months[month - 1]} {year}</p></div></div>
              <div className="workforce-metrics">
                <MetricValue label={text.manhours} value={data.summary.totalManhours.toLocaleString()} />
                <MetricValue label={text.workdays} value={data.summary.totalWorkingDays.toLocaleString()} />
                <MetricValue label={text.manpower} value={data.summary.averageManpower?.toLocaleString(undefined, { maximumFractionDigits: 2 }) ?? '—'} />
              </div>
            </article>

            <article className="panel hse-workforce-panel">
              <div className="panel-heading"><div><h2>Action follow-up</h2><p>Operational actions from the selected dataset.</p></div></div>
              <div className="workforce-metrics">
                <MetricValue label={text.openActions} value={data.summary.openCorrectiveActions.toLocaleString()} />
                <MetricValue label={text.overdueActions} value={data.summary.overdueActions.toLocaleString()} />
                <MetricValue label="Lost workdays" value={data.summary.lostWorkdays.toLocaleString()} />
              </div>
              {data.fireExtinguishers.length > 0 && (
                <div className="fire-extinguisher-summary">
                  <strong>Fire extinguishers</strong>
                  {data.fireExtinguishers.map((item) => <span key={item.equipmentType}>{item.equipmentType}: {item.total}</span>)}
                </div>
              )}
            </article>
          </section>
        </>
      ) : null}

      <section className="dashboard-workspace-grid">
        <article className="panel dashboard-insight-panel">
          <div className="panel-heading">
            <div><h2>{text.workspaceTitle}</h2><p>{text.workspaceDescription}</p></div>
          </div>
          {workspaceLinks.length > 0 ? (
            <div className="quick-links">
              {workspaceLinks.map(({ id, path, label, detail, icon: LinkIcon, tone }) => (
                <Link to={path} key={id}>
                  <span className={`quick-link-icon quick-link-${tone}`}><LinkIcon size={17} /></span>
                  <span><strong>{label}</strong><small>{detail}</small></span>
                </Link>
              ))}
            </div>
          ) : <div className="panel-empty"><ShieldAlert size={20} /><strong>No module access assigned</strong></div>}
        </article>

        <article className="panel activity-panel">
          <div className="panel-heading">
            <div><h2>{text.recentActivity}</h2><p>{text.recentDescription}</p></div>
            {!activityLoading && !activityError && <span className="count-pill">{activities.length}</span>}
          </div>
          {!hasPermission('audit.read') ? (
            <div className="panel-empty"><ShieldAlert size={20} /><strong>{text.activityRestricted}</strong></div>
          ) : activityLoading ? (
            <div className="panel-empty"><span className="loading-line" /><span className="loading-line loading-line-short" /></div>
          ) : activityError ? (
            <div className="panel-empty"><ShieldAlert size={20} /><strong>{text.activityError}</strong><span>{activityError}</span></div>
          ) : activities.length === 0 ? (
            <div className="panel-empty"><Activity size={20} /><strong>{text.noActivity}</strong></div>
          ) : (
            <div className="activity-list">
              {activities.map((activity, index) => (
                <div className="activity-item" key={`${activity.entity_id}-${activity.created_at}-${index}`}>
                  <span className="activity-icon"><Activity size={15} /></span>
                  <div className="activity-copy">
                    <strong>{activity.action.replaceAll('.', ' ')}</strong>
                    <span>{activity.entity_type} · {activity.entity_id}</span>
                  </div>
                  <time dateTime={activity.created_at}>{formatRelativeTime(activity.created_at)}</time>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>
    </div>
  )
}

function SummaryPanel({ title, empty, children }: { title: string; empty: string; children: ReactNode }) {
  const hasContent = Array.isArray(children) ? children.some((child) => child !== null && child !== false) : children !== null
  return (
    <article className="panel hse-summary-panel">
      <div className="panel-heading"><div><h2>{title}</h2></div></div>
      {hasContent ? <div className="hse-summary-content">{children}</div> : <div className="chart-empty chart-empty-short">{empty}</div>}
    </article>
  )
}

function SummaryLine({ label, value, tone }: { label: string; value: number; tone: string }) {
  return <div className="summary-line"><span className={`summary-dot summary-dot-${tone}`} /> <span>{label}</span><strong>{value}</strong></div>
}

function MetricValue({ label, value }: { label: string; value: string }) {
  return <div className="workforce-metric"><span>{label}</span><strong>{value}</strong></div>
}

export default DashboardPage
