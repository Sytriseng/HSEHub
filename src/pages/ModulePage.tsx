import { useEffect, useState } from 'react'
import { ArrowLeft, Construction, ListFilter, ShieldCheck } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { navigationItems } from '../config/navigation'
import { api } from '../services/api'

const apiModules: Record<string,string> = {
  incidents:'incidents', inspections:'inspections', risk:'hirarc', chemical:'chemicals',
  training:'training', permits:'ptw', ppe:'ppe', 'fire-safety':'fire-safety'
}

function ModulePage() {
  const { moduleId } = useParams()
  const module = navigationItems.find((item) => item.id === moduleId)
  const [records,setRecords]=useState<Record<string,unknown>[]>([])
  const [json,setJson]=useState('{}')
  const [error,setError]=useState('')
  const [loading,setLoading]=useState(false)

  const apiModule=moduleId ? apiModules[moduleId] : undefined

  async function refresh() {
    if (!apiModule) return
    setLoading(true); setError('')
    try {
      const response=await api<{success:boolean;data:Record<string,unknown>[]}>(`/modules/${apiModule}`)
      setRecords(response.data)
    } catch (caught) { setError(caught instanceof Error?caught.message:'Unable to load records') } finally { setLoading(false) }
  }

  useEffect(() => {
    if (!apiModule) return
    api<{success:boolean;data:Record<string,unknown>[]}>(`/modules/${apiModule}`)
      .then((response) => setRecords(response.data))
      .catch((caught) => setError(caught instanceof Error ? caught.message : 'Unable to load records'))
  }, [apiModule])

  async function createRecord() {
    if (!apiModule) return
    try {
      const body=JSON.parse(json) as Record<string,unknown>
      await api(`/modules/${apiModule}`,{method:'POST',body:JSON.stringify(body)})
      setJson('{}'); await refresh()
    } catch (caught) { setError(caught instanceof Error?caught.message:'Invalid record') }
  }

  async function deleteRecord(id: unknown) {
    if (!apiModule || typeof id !== 'string') return
    if (!window.confirm('Delete this record?')) return
    try { await api(`/modules/${apiModule}/${id}`,{method:'DELETE'}); await refresh() } catch (caught) { setError(caught instanceof Error?caught.message:'Unable to delete record') }
  }

  if (!module) return <NotFoundModule />

  const Icon = module.icon
  return (
    <div className="module-page">
      <PageHeader eyebrow={module.section} title={module.label} description={module.description} />
      {!apiModule ? (
        <div className="module-demo-banner">
          <span className="module-demo-icon"><Construction size={17} /></span>
          <div><strong>Phase 1 foundation · Module workspace</strong><p>This destination is preserved and will connect to its dedicated workflow in subsequent configuration.</p></div>
          <span className="module-demo-tag">DEMO</span>
        </div>
      ) : (
        <div className="module-demo-banner">
          <span className="module-demo-icon"><ShieldCheck size={17} /></span>
          <div><strong>API-backed HSE module</strong><p>Records are stored in PostgreSQL development data when connected and authorized.</p></div>
          <span className="module-demo-tag">LIVE DATA</span>
        </div>
      )}
      {apiModule ? <div className="module-content-grid">
        <section className="panel module-main-card">
          <div className="module-main-icon"><Icon size={23} /></div>
          <div className="module-main-content">
            <h2>{module.label}</h2>
            {error && <p style={{color:'#b42318'}}>{error}</p>}
            {loading ? <p>Loading records…</p> : records.length === 0 ? <p>No records have been created.</p> : (
              <div style={{display:'grid',gap:8}}>{records.map((record)=><article key={String(record.id)} className="panel" style={{padding:12,display:'flex',justifyContent:'space-between',gap:12}}>
                <code style={{overflowWrap:'anywhere'}}>{JSON.stringify(record)}</code>
                <button className="button button-secondary" onClick={()=>void deleteRecord(record.id)}>Delete</button>
              </article>)}</div>
            )}
          </div>
        </section>
        <aside className="panel module-side-card">
          <span className="module-side-kicker">CREATE RECORD</span>
          <h3>Validated API payload</h3>
          <textarea value={json} onChange={(event)=>setJson(event.target.value)} aria-label="Record JSON" rows={10} style={{width:'100%',fontFamily:'monospace'}} />
          <button className="button button-primary" onClick={()=>void createRecord()} style={{marginTop:12}}>Create record</button>
        </aside>
      </div> : <div className="module-content-grid">
        <section className="panel module-main-card">
          <div className="module-main-icon"><Icon size={23} /></div>
          <div className="module-main-content"><span className="module-status"><span /> Foundation ready</span><h2>{module.label}</h2><p>{module.description}</p>
            <div className="module-info-list"><div><ShieldCheck size={16} /><span>Single-company workspace</span></div><div><ListFilter size={16} /><span>Server-side workflows planned</span></div></div>
            <Link to="/" className="button button-secondary"><ArrowLeft size={15} /> Return to dashboard</Link>
          </div>
        </section>
      </div>}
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
