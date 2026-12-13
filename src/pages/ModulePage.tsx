import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Construction,
  FilePlus2,
  Pencil,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import DataTable, { type DataColumn } from '../components/DataTable'
import PageHeader from '../components/PageHeader'
import RecordFormDialog from '../components/RecordFormDialog'
import StatusBadge from '../components/StatusBadge'
import { moduleFields } from '../config/moduleFields'
import { navigationItems } from '../config/navigation'
import { useAuth } from '../context/useAuth'
import { api } from '../services/api'

type ModuleRecord = Record<string, unknown> & { id?: string }
type ModulePageResponse = {
  data: ModuleRecord[]
  pagination?: { page: number; limit: number; total: number }
}

const pageSize = 25

function formatValue(value: unknown) {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) return value.map((item) => typeof item === 'string' ? item : 'Item').join(', ')
  return 'Structured data'
}

function ModulePage() {
  const { moduleId } = useParams()
  const module = navigationItems.find((item) => item.id === moduleId)
  const definition = moduleId ? moduleFields[moduleId] : undefined
  const { hasPermission } = useAuth()
  const [records, setRecords] = useState<ModuleRecord[]>([])
  const [total, setTotal] = useState(0)
  const [pageState, setPageState] = useState({ moduleId: moduleId ?? '', page: 1 })
  const page = pageState.moduleId === moduleId ? pageState.page : 1
  const [dataSet, setDataSet] = useState<'actual' | 'demo'>('actual')
  const [searchQuery, setSearchQuery] = useState('')
  const [yearFilter, setYearFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [dialogMode, setDialogMode] = useState<'create' | 'edit' | null>(null)
  const [selectedRecord, setSelectedRecord] = useState<ModuleRecord | undefined>()
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [mutatingId, setMutatingId] = useState<string | null>(null)

  const canRead = definition ? hasPermission(definition.readPermission) : false
  const canCreate = definition ? hasPermission(definition.createPermission) : false
  const canUpdate = definition ? hasPermission(definition.updatePermission) : false
  const canDelete = definition ? hasPermission(definition.deletePermission) : false
  const setPage = useCallback((update: (current: number) => number) => {
    setPageState((current) => ({
      moduleId: moduleId ?? '',
      page: update(current.moduleId === moduleId ? current.page : 1),
    }))
  }, [moduleId])

  const loadRecords = useCallback(async (requestedPage: number, showLoading = true) => {
    if (!definition || !canRead) return
    if (showLoading) {
      setLoading(true)
      setError(null)
    }
    try {
      const filters = new URLSearchParams({
        page: String(requestedPage),
        limit: String(pageSize),
        dataset: dataSet,
      })
      if (searchQuery.trim()) filters.set('search', searchQuery.trim())
      if (yearFilter) filters.set('year', yearFilter)
      const response = await api<ModulePageResponse>(`/modules/${definition.apiModule}?${filters.toString()}`)
      if (!Array.isArray(response.data)) throw new Error('The API returned an unexpected record list.')
      setRecords(response.data)
      setTotal(response.pagination?.total ?? response.data.length)
    } catch (caught) {
      setRecords([])
      setTotal(0)
      setError(caught instanceof Error ? caught.message : 'Unable to load records.')
    } finally {
      setLoading(false)
    }
  }, [canRead, dataSet, definition, searchQuery, yearFilter])

  const deleteRecord = useCallback(async (record: ModuleRecord) => {
    if (!definition || typeof record.id !== 'string') return
    const recordName = formatValue(record[definition.fields[0]?.name ?? ''])
    if (!window.confirm(`Delete "${recordName}"? This action cannot be undone.`)) return
    setMutatingId(record.id)
    setError(null)
    try {
      await api(`/modules/${definition.apiModule}/${record.id}?dataset=${dataSet}`, { method: 'DELETE' })
      if (records.length === 1 && page > 1) {
        setLoading(true)
        setPage((current) => current - 1)
      }
      else await loadRecords(page)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to delete this record.')
    } finally {
      setMutatingId(null)
    }
  }, [dataSet, definition, loadRecords, page, records.length, setPage])

  useEffect(() => {
    if (definition && canRead) void Promise.resolve().then(() => loadRecords(page, false))
  }, [canRead, definition, loadRecords, page])

  useEffect(() => {
    setPageState({ moduleId: moduleId ?? '', page: 1 })
    setSearchQuery('')
    setYearFilter('')
  }, [moduleId])

  const columns = useMemo<DataColumn<ModuleRecord>[]>(() => {
    if (!definition) return []
    const recordFields = definition.fields.slice(0, 4)
    const statusField = definition.fields.find((field) => (
      field.name === 'status' || field.name.endsWith('_status') || field.name === 'attendance'
    ))
    if (statusField && !recordFields.some((field) => field.name === statusField.name)) {
      recordFields.push(statusField)
    }
    const searchableRecord = (row: ModuleRecord) => Object.entries(row)
      .map(([key, value]) => `${key} ${formatValue(value)}`)
      .join(' ')
    const visibleColumns: DataColumn<ModuleRecord>[] = recordFields.map((field, index) => ({
      key: field.name,
      header: field.label,
      searchText: searchableRecord,
      sortValue: (row) => {
        const value = row[field.name]
        return typeof value === 'number' ? value : formatValue(value)
      },
      render: (row) => field === statusField ? (
        <StatusBadge status={formatValue(row[field.name]) === '—' ? 'Unknown' : formatValue(row[field.name])} />
      ) : index === 0 ? (
          <div className="record-cell">
            <strong>{formatValue(row[field.name])}</strong>
            <span>{row.id ? `ID ${row.id}` : 'Record'}</span>
          </div>
        ) : (
          <span className="table-secondary">{formatValue(row[field.name])}</span>
        ),
    }))
    if (canUpdate || canDelete) {
      visibleColumns.push({
        key: 'actions',
        header: 'Actions',
        className: 'table-actions-cell',
        render: (row) => (
          <div className="table-actions">
            {canUpdate && (
              <button
                type="button"
                className="icon-button table-action-button"
                aria-label={`Edit ${formatValue(row[recordFields[0]?.name ?? ''])}`}
                title="Edit record"
                disabled={!row.id || mutatingId === row.id}
                onClick={() => {
                  setSelectedRecord(row)
                  setFormError(null)
                  setDialogMode('edit')
                }}
              >
                <Pencil size={15} />
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                className="icon-button table-action-button table-action-delete"
                aria-label={`Delete ${formatValue(row[recordFields[0]?.name ?? ''])}`}
                title="Delete record"
                disabled={!row.id || mutatingId === row.id}
                onClick={() => void deleteRecord(row)}
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        ),
      })
    }
    return visibleColumns
  }, [canDelete, canUpdate, definition, deleteRecord, mutatingId])

  if (!module) return <NotFoundModule />

  const Icon = module.icon

  const openCreateDialog = () => {
    setSelectedRecord(undefined)
    setFormError(null)
    setDialogMode('create')
  }

  const saveRecord = async (payload: Record<string, unknown>) => {
    if (!definition || !dialogMode) return
    setSaving(true)
    setFormError(null)
    try {
      const isEditing = dialogMode === 'edit' && typeof selectedRecord?.id === 'string'
      const path = `/modules/${definition.apiModule}${isEditing ? `/${selectedRecord.id}` : ''}?dataset=${dataSet}`
      await api(path, {
        method: isEditing ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      })
      setDialogMode(null)
      setSelectedRecord(undefined)
      await loadRecords(page)
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : 'Unable to save this record.')
    } finally {
      setSaving(false)
    }
  }

  if (definition && !canRead) {
    return (
      <div className="module-page">
        <PageHeader eyebrow={module.section} title={module.label} description={module.description} />
        <section className="panel access-denied-panel">
          <span className="access-denied-icon"><ShieldAlert size={20} /></span>
          <div>
            <h2>Access is restricted</h2>
            <p>Your role does not include permission to view this module. Contact your HSEHUB administrator if you need access.</p>
            <Link to="/" className="button button-secondary"><ArrowLeft size={15} /> Return to dashboard</Link>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="module-page">
      <PageHeader
        eyebrow={module.section}
        title={module.label}
        description={module.description}
        action={definition && canCreate ? (
          <button
            type="button"
            className="button button-primary"
            aria-label={`Create new ${module.label.toLowerCase()} record`}
            onClick={openCreateDialog}
          >
            <FilePlus2 size={16} /><span>New record</span>
          </button>
        ) : undefined}
      />
      {!definition ? (
        <>
          <div className="module-demo-banner">
            <span className="module-demo-icon"><Construction size={18} /></span>
            <div>
              <strong>Workflow not connected</strong>
              <p>This destination is part of the HSEHUB navigation, but its dedicated workflow is not available yet. No sample records are presented as live data.</p>
            </div>
            <span className="module-demo-tag">IN DEVELOPMENT</span>
          </div>
          <section className="panel module-main-card">
            <span className="module-main-icon"><Icon size={22} /></span>
            <div className="module-main-content">
              <span className="module-status"><span /> Navigation destination</span>
              <h2>{module.label}</h2>
              <p>{module.description}</p>
              <Link to="/" className="button button-secondary"><ArrowLeft size={15} /> Return to dashboard</Link>
            </div>
          </section>
        </>
      ) : (
        <>
          <div className="module-toolbar">
            <div className="module-data-status">
              <span className={`module-status ${dataSet === 'demo' ? 'module-status-demo' : ''}`}><span /> {dataSet === 'demo' ? 'Demonstration dataset' : 'Actual records'}</span>
              <span>{dataSet === 'demo' ? 'Demo records are tagged and excluded from actual reporting.' : 'Records are scoped by your account permissions.'}</span>
            </div>
            <div className="module-filters">
              <label className="filter-control module-search-control">
                <span>Search records</span>
                <span className="module-search-field">
                  <Search size={15} aria-hidden="true" />
                  <input
                    type="search"
                    value={searchQuery}
                    maxLength={200}
                    onChange={(event) => {
                      setSearchQuery(event.target.value)
                      setLoading(true)
                      setPage(() => 1)
                    }}
                  />
                </span>
              </label>
              {definition.yearColumn && (
                <label className="filter-control">
                  <span>Year</span>
                  <select value={yearFilter} onChange={(event) => {
                    setYearFilter(event.target.value)
                    setLoading(true)
                    setPage(() => 1)
                  }}>
                    <option value="">All years</option>
                    {Array.from({ length: 6 }, (_, index) => new Date().getFullYear() - index).map((year) => (
                      <option value={year} key={year}>{year}</option>
                    ))}
                  </select>
                </label>
              )}
              <div className="dataset-toggle" role="group" aria-label="Select record dataset">
                <button type="button" className={dataSet === 'actual' ? 'is-selected' : ''} aria-pressed={dataSet === 'actual'} onClick={() => {
                  setDataSet('actual')
                  setLoading(true)
                  setPage(() => 1)
                }}>Actual</button>
                <button type="button" className={dataSet === 'demo' ? 'is-selected' : ''} aria-pressed={dataSet === 'demo'} onClick={() => {
                  setDataSet('demo')
                  setLoading(true)
                  setPage(() => 1)
                }}>Demo</button>
              </div>
            <button type="button" className="button button-secondary" onClick={() => void loadRecords(page)} disabled={loading}>
              <RefreshCw size={15} className={loading ? 'is-spinning' : undefined} /> Refresh
            </button>
            </div>
          </div>

          <section className="panel module-records-panel">
            <div className="panel-heading module-records-heading">
              <div>
                <h2>{module.label} records</h2>
                <p>{total.toLocaleString()} {total === 1 ? 'record' : 'records'} available in this workspace</p>
              </div>
              <span className="count-pill">{loading ? '…' : total.toLocaleString()}</span>
            </div>
            {error ? (
              <div className="module-error-state" role="alert">
                <ShieldAlert size={20} aria-hidden="true" />
                <div>
                  <h3>Unable to load records</h3>
                  <p>{error}</p>
                  <button type="button" className="button button-secondary" onClick={() => void loadRecords(page)} disabled={loading}>
                    <RefreshCw size={15} /> Try again
                  </button>
                </div>
              </div>
            ) : loading && records.length === 0 ? (
              <div className="records-loading" aria-live="polite">
                <RefreshCw size={18} className="is-spinning" /><span>Loading records…</span>
              </div>
            ) : records.length === 0 ? (
              <div className="module-empty-state">
                <span className="module-empty-icon"><Icon size={22} /></span>
                <h3>No records yet</h3>
                <p>{canCreate ? 'Create the first record for this module.' : 'Records will appear here when available to your role.'}</p>
                {canCreate && <button type="button" className="button button-primary" onClick={openCreateDialog}><FilePlus2 size={15} /> New record</button>}
              </div>
            ) : (
              <>
                <DataTable
                  key={moduleId}
                  columns={columns}
                  rows={records}
                  getRowKey={(row) => String(row.id ?? '')}
                  searchLabel={`Search ${module.label.toLowerCase()} on this page`}
                  emptyMessage="No records on this page match your search."
                  showSearch={false}
                />
                <div className="pagination-bar">
                  <span>Page {page} of {Math.max(1, Math.ceil(total / pageSize))}</span>
                  <div>
                    <button type="button" className="button button-secondary pagination-button" onClick={() => {
                      setLoading(true)
                      setPage((current) => Math.max(1, current - 1))
                    }} disabled={page <= 1 || loading}>
                      <ChevronLeft size={15} /> Previous
                    </button>
                    <button type="button" className="button button-secondary pagination-button" onClick={() => {
                      setLoading(true)
                      setPage((current) => current + 1)
                    }} disabled={page >= Math.ceil(total / pageSize) || loading}>
                      Next <ChevronRight size={15} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        </>
      )}

      {definition && dialogMode && (
        <RecordFormDialog
          key={`${dialogMode}-${selectedRecord?.id ?? 'new'}`}
          title={dialogMode === 'create' ? `Create ${module.label.toLowerCase()} record` : `Edit ${module.label.toLowerCase()} record`}
          description="Enter the record details below. The server validates the data and your access before saving."
          definition={definition}
          initialRecord={selectedRecord}
          error={formError}
          saving={saving}
          onClose={() => {
            if (!saving) {
              setDialogMode(null)
              setFormError(null)
            }
          }}
          onSubmit={(payload) => void saveRecord(payload)}
        />
      )}
    </div>
  )
}

function NotFoundModule() {
  return (
    <div className="module-page">
      <PageHeader title="Module not found" description="This module is not part of the current HSEHUB navigation." />
      <section className="panel module-main-card">
        <p>Choose an available destination from the navigation menu.</p>
        <Link to="/" className="button button-primary"><ArrowLeft size={15} /> Return to dashboard</Link>
      </section>
    </div>
  )
}

export default ModulePage
