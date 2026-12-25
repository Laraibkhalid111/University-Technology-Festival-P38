import { useCallback, useState } from 'react'
import { api, getErrorMessage } from './api.jsx'
import { useLoad } from './useLoad.js'
import { useIdempotentWrite } from './useIdempotentWrite.js'
import PageHeader from './PageHeader.jsx'
import LoadState from './LoadState.jsx'
import SessionTime from './SessionTime.jsx'
import { formatEventTime } from './time.js'
import { Input } from './AceInput.jsx'
import { Label } from './AceLabel.jsx'

const loadVenues = () => api.get('/admin/venues')

function VenueForm({ item, onSaved }) {
  const write = useIdempotentWrite()
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const prefix = item?.id ?? 'new-venue'
  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const body = Object.fromEntries(new FormData(form))
    setBusy(true)
    setResult(null)
    try {
      await write(item ? 'put' : 'post', item ? '/admin/venues/' + item.id : '/admin/venues',
        { ...body, seats: Number(body.seats) })
      if (!item) form.reset()
      onSaved()
      setResult({ message: 'Venue saved.' })
    } catch (error) {
      setResult({ error: true, message: getErrorMessage(error) })
    } finally {
      setBusy(false)
    }
  }
  return <form className="card form stack" onSubmit={submit}>
    <h3 className="card__title">{item?.name ?? 'Add venue'}</h3>
    <div className="field"><Label htmlFor={prefix + '-code'}>Venue code</Label>
      <Input id={prefix + '-code'} name="code" defaultValue={item?.code} required /></div>
    <div className="field"><Label htmlFor={prefix + '-name'}>Venue name</Label>
      <Input id={prefix + '-name'} name="name" defaultValue={item?.name} required /></div>
    <div className="field"><Label htmlFor={prefix + '-seats'}>Seat count</Label>
      <Input id={prefix + '-seats'} name="seats" type="number" min="1" step="1" defaultValue={item?.seats} required /></div>
    <div className="actions"><button className="button button--primary" disabled={busy}>{item ? 'Save venue' : 'Add venue'}</button></div>
    {result && <p role={result.error ? 'alert' : 'status'}>{result.message}</p>}
  </form>
}

function AllocationAudit() {
  const [filters, setFilters] = useState({})
  const load = useCallback(() => api.get('/admin/allocation-audit', { params: filters }), [filters])
  const { data, error, loading, reload } = useLoad(load, 'Could not load allocation history.')
  function filter(event) {
    event.preventDefault()
    setFilters(Object.fromEntries(new FormData(event.currentTarget)))
  }
  return <section className="section stack">
    <h2 className="section-title">Allocation history</h2>
    <form className="toolbar" onSubmit={filter}>
      <div className="field"><Label htmlFor="audit-code">Event code</Label><Input id="audit-code" name="event" /></div>
      <div className="field"><Label htmlFor="audit-action">Action</Label>
        <select id="audit-action" name="action">
          <option value="">All actions</option><option>Allocated</option><option>Moved</option><option>Judges assigned</option>
        </select>
      </div>
      <button className="button button--secondary">Filter history</button>
    </form>
    <LoadState loading={loading} error={error} onRetry={reload} />
    {data && !data.items.length && <p className="empty">No matching allocation records.</p>}
    {data?.items.map(item => <article className="card stack" key={item._id}>
      <h3 className="card__title"><code>{item.code}</code> · {item.action}</h3>
      <dl className="details">
        <dt>Actor</dt><dd>{item.actorName}</dd>
        <dt>Festival time</dt><dd>{formatEventTime(item.minute)} PKT</dd>
        <dt>Before</dt><dd><SessionTime allocation={item.before?.allocation} /></dd>
        <dt>After</dt><dd><SessionTime allocation={item.after?.allocation} /></dd>
        {item.after?.format === 'Competition' && <>
          <dt>Judges before</dt><dd>{item.before?.judgeNames?.join(', ') || 'None'}</dd>
          <dt>Judges after</dt><dd>{item.after?.judgeNames?.join(', ') || 'None'}</dd>
        </>}
      </dl>
    </article>)}
  </section>
}

export default function Venues() {
  const { data, error, loading, reload } = useLoad(loadVenues, 'Could not load venues.')
  return <section className="stack">
    <PageHeader eyebrow="Administrator" title="Venues and Allocations" />
    <LoadState loading={loading} error={error} onRetry={reload} />
    <section className="section stack">
      <h2 className="section-title">Venues</h2>
      <div className="dashboard-grid">
        <VenueForm onSaved={reload} />
        {data?.items.map(item => <VenueForm key={item.id} item={item} onSaved={reload} />)}
      </div>
    </section>
    <AllocationAudit />
  </section>
}
