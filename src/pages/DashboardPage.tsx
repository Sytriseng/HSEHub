import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  FileClock,
  Flame,
  HeartPulse,
  MoreHorizontal,
  ShieldAlert,
  UsersRound,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import DashboardCard from '../components/DashboardCard'
import DataTable, { type DataColumn } from '../components/DataTable'
import PageHeader from '../components/PageHeader'
import StatusBadge from '../components/StatusBadge'
import {
  complianceTrend,
  correctiveActions,
  dashboardMetrics,
  expiryRecords,
  incidentTrend,
  pillarCompliance,
  recentActivities,
  safetyMetrics,
} from '../modules/dashboard/demoData'
import type { CorrectiveAction, ExpiryRecord } from '../types/dashboard'
import { api } from '../services/api'

const expiryColumns: DataColumn<ExpiryRecord>[] = [
  {
    key: 'record',
    header: 'Record',
    searchText: (row) => `${row.record} ${row.reference} ${row.owner}`,
    render: (row) => (
      <div className="record-cell">
        <strong>{row.record}</strong>
        <span>{row.reference}</span>
      </div>
    ),
  },
  {
    key: 'owner',
    header: 'Owner',
    searchText: (row) => row.owner,
    render: (row) => <span className="table-secondary">{row.owner}</span>,
  },
  {
    key: 'dueDate',
    header: 'Due date',
    searchText: (row) => row.dueDate,
    render: (row) => <span className="table-secondary">{row.dueDate}</span>,
  },
  {
    key: 'status',
    header: 'Status',
    searchText: (row) => row.status,
    render: (row) => <StatusBadge status={row.status} />,
  },
]

const actionColumns: DataColumn<CorrectiveAction>[] = [
  {
    key: 'action',
    header: 'Corrective action',
    searchText: (row) => `${row.title} ${row.id} ${row.area}`,
    render: (row) => (
      <div className="record-cell">
        <strong>{row.title}</strong>
        <span>{row.id} · {row.area}</span>
      </div>
    ),
  },
  {
    key: 'owner',
    header: 'Assigned to',
    searchText: (row) => row.owner,
    render: (row) => <span className="table-secondary">{row.owner}</span>,
  },
  {
    key: 'dueDate',
    header: 'Due date',
    searchText: (row) => row.dueDate,
    render: (row) => <span className="table-secondary">{row.dueDate}</span>,
  },
  {
    key: 'priority',
    header: 'Priority',
    searchText: (row) => row.priority,
    render: (row) => <span className={`priority-label priority-${row.priority.toLowerCase()}`}>{row.priority}</span>,
  },
]

const activityIcons = {
  incident: ShieldAlert,
  document: FileClock,
  inspection: ClipboardCheck,
  training: UsersRound,
}

function DashboardPage() {
  const [liveStatus,setLiveStatus]=useState<'loading'|'live'|'demo'>('loading')
  useEffect(()=>{
    api<{success:boolean;data:Record<string,number|string>}>('/dashboard/kpis')
      .then(()=>setLiveStatus('live'))
      .catch(()=>setLiveStatus('demo'))
  },[])
  return (
    <div className="dashboard-page">
      <PageHeader
        eyebrow="Wednesday, December 9, 2026"
        title="Good morning, Jordan"
        description="Here’s your organization’s health, safety and environment overview."
        action={
          <Link className="button button-primary" to="/modules/reports" aria-label="View reports">
            <span>View reports</span>
            <ArrowRight size={16} />
          </Link>
        }
      />

      <div className="demo-banner">
        <span className="demo-banner-icon"><Flame size={15} /></span>
        <strong>{liveStatus === 'live' ? 'LIVE DATABASE' : liveStatus === 'loading' ? 'CHECKING DATA SOURCE' : 'DEMO DATA'}</strong>
        <span>{liveStatus === 'live' ? 'KPI data is available from the API-backed development database.' : liveStatus === 'loading' ? 'Connecting to the HSEHUB API.' : 'The API is unavailable or the account is not approved; displayed figures remain illustrative.'}</span>
        <span className="demo-banner-period">Reporting period: Jan – Dec 2026</span>
      </div>

      <section className="overview-grid" aria-label="Compliance overview">
        {dashboardMetrics.map((metric, index) => {
          const Icon = [ShieldAlert, CheckCircle2, CalendarClock, Clock3][index]
          return (
            <article className={`overview-card overview-${metric.tone}`} key={metric.label}>
              <div className="overview-card-top">
                <span>{metric.label}</span>
                <span className="overview-icon"><Icon size={17} aria-hidden="true" /></span>
              </div>
              <strong>{metric.value}</strong>
              <div className="overview-card-footer">
                <span className={`overview-change ${metric.tone === 'red' ? 'change-alert' : ''}`}>
                  {metric.tone === 'teal' ? <ArrowUpRight size={13} /> : metric.tone === 'red' ? <ArrowDownRight size={13} /> : null}
                  {metric.change}
                </span>
                <span>{metric.context}</span>
              </div>
            </article>
          )
        })}
      </section>

      <section className="safety-metrics-grid" aria-label="Safety performance indicators">
        {safetyMetrics.map((metric, index) => {
          const icons = [ShieldAlert, UsersRound, HeartPulse, Clock3, ArrowUpRight, ArrowUpRight, CheckCircle2]
          const icon = icons[index]
          return (
            <DashboardCard
              key={metric.label}
              label={metric.label}
              value={metric.value}
              detail={metric.detail}
              icon={icon}
              tone={index < 3 ? 'blue' : index < 5 ? 'violet' : 'green'}
            />
          )
        })}
      </section>

      <section className="charts-grid" aria-label="HSE charts">
        <article className="panel chart-panel incident-chart-panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title-row"><h2>Incident trend</h2><span className="chart-period">2026</span></div>
              <p>Incidents and near misses by month</p>
            </div>
            <span className="icon-button subtle-icon-button" aria-hidden="true"><MoreHorizontal size={19} /></span>
          </div>
          <div className="chart-legend">
            <span><i className="legend-dot legend-incident" /> Incidents</span>
            <span><i className="legend-dot legend-nearmiss" /> Near misses</span>
          </div>
          <div className="chart-area incident-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={incidentTrend} margin={{ top: 8, right: 6, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="incidentFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0d9385" stopOpacity={0.17} />
                    <stop offset="100%" stopColor="#0d9385" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="nearMissFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6b8ee8" stopOpacity={0.12} />
                    <stop offset="100%" stopColor="#6b8ee8" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#edf0f3" strokeDasharray="3 4" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#8a95a4', fontSize: 11 }} dy={8} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#8a95a4', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ border: '1px solid #e6eaee', borderRadius: 9, fontSize: 12, boxShadow: '0 8px 24px #172b4d12' }}
                />
                <Area type="monotone" dataKey="incidents" name="Incidents" stroke="#0c9385" strokeWidth={2.2} fill="url(#incidentFill)" />
                <Area type="monotone" dataKey="nearMiss" name="Near misses" stroke="#6b8ee8" strokeWidth={2} fill="url(#nearMissFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="panel chart-panel compliance-chart-panel">
          <div className="panel-heading">
            <div>
              <h2>HSE compliance</h2>
              <p>Overall compliance score through 2026</p>
            </div>
            <span className="chart-kpi"><strong>92.4%</strong><span><ArrowUpRight size={13} /> 2.1%</span></span>
          </div>
          <div className="chart-area compliance-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={complianceTrend} margin={{ top: 18, right: 8, left: -23, bottom: 0 }}>
                <defs>
                  <linearGradient id="complianceFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#42b99d" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="#42b99d" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#edf0f3" strokeDasharray="3 4" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#8a95a4', fontSize: 11 }} dy={8} />
                <YAxis domain={[75, 100]} axisLine={false} tickLine={false} tick={{ fill: '#8a95a4', fontSize: 11 }} tickFormatter={(value: number) => `${value}%`} />
                <Tooltip formatter={(value) => [`${value}%`, 'Compliance']} contentStyle={{ border: '1px solid #e6eaee', borderRadius: 9, fontSize: 12 }} />
                <Area type="monotone" dataKey="compliance" stroke="#22a58d" strokeWidth={2.4} fill="url(#complianceFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="panel chart-panel pillar-panel">
          <div className="panel-heading">
            <div>
              <h2>Compliance by pillar</h2>
              <p>Current performance breakdown</p>
            </div>
            <span className="icon-button subtle-icon-button" aria-hidden="true"><MoreHorizontal size={19} /></span>
          </div>
          <div className="pillar-content">
            <div className="pillar-chart">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pillarCompliance} dataKey="value" nameKey="pillar" innerRadius={49} outerRadius={67} paddingAngle={4} stroke="none">
                    {pillarCompliance.map((entry) => <Cell key={entry.pillar} fill={entry.color} />)}
                  </Pie>
                  <Tooltip formatter={(value) => [`${value}%`, 'Compliance']} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pillar-chart-center"><strong>91%</strong><span>Average</span></div>
            </div>
            <div className="pillar-legend">
              {pillarCompliance.map((pillar) => (
                <div className="pillar-legend-row" key={pillar.pillar}>
                  <span className="pillar-legend-label"><i style={{ backgroundColor: pillar.color }} />{pillar.pillar}</span>
                  <strong>{pillar.value}%</strong>
                </div>
              ))}
            </div>
          </div>
        </article>
      </section>

      <section className="panel table-panel">
        <div className="panel-heading table-panel-heading">
          <div>
            <div className="panel-title-row"><h2>Upcoming expiry records</h2><span className="count-pill">4</span></div>
            <p>Records requiring attention in the next 30 days</p>
          </div>
          <Link className="text-link" to="/modules/documents">View all records <ArrowRight size={14} /></Link>
        </div>
        <DataTable
          columns={expiryColumns}
          rows={expiryRecords}
          getRowKey={(row) => row.id}
          searchLabel="Filter records..."
          emptyMessage="No expiry records match your search."
        />
      </section>

      <section className="lower-grid">
        <article className="panel activity-panel">
          <div className="panel-heading">
            <div><h2>Recent activity</h2><p>Latest updates across your HSE workspace</p></div>
            <Link className="text-link" to="/modules/reports">Activity log <ArrowRight size={14} /></Link>
          </div>
          <div className="activity-list">
            {recentActivities.map((activity) => {
              const Icon = activityIcons[activity.kind]
              return (
                <div className="activity-item" key={activity.id}>
                  <span className={`activity-icon activity-${activity.kind}`}><Icon size={16} /></span>
                  <div className="activity-copy"><strong>{activity.title}</strong><span>{activity.detail}</span></div>
                  <time>{activity.time}</time>
                </div>
              )
            })}
          </div>
          <div className="demo-inline-note"><span /> Sample activity · DEMO DATA</div>
        </article>

        <article className="panel priority-panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title-row"><h2>Outstanding actions</h2><span className="count-pill count-pill-alert">8</span></div>
              <p>Corrective actions still in progress</p>
            </div>
            <Link className="text-link" to="/modules/inspections">See all <ArrowRight size={14} /></Link>
          </div>
          <div className="priority-summary">
            <span><i className="priority-dot priority-dot-high" /> 2 high</span>
            <span><i className="priority-dot priority-dot-medium" /> 4 medium</span>
            <span><i className="priority-dot priority-dot-low" /> 2 low</span>
          </div>
          <DataTable
            columns={actionColumns}
            rows={correctiveActions}
            getRowKey={(row) => row.id}
            searchLabel="Filter actions..."
            emptyMessage="No corrective actions match your search."
          />
        </article>
      </section>

      <div className="dashboard-bottom-note">
        <span><CheckCircle2 size={14} /> Data last refreshed: Today, 08:15 AM</span>
        <span>All dashboard content is illustrative and not connected to a live HSE data source.</span>
      </div>
    </div>
  )
}

export default DashboardPage
