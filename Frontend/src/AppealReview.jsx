import { useState } from 'react'
import { api } from './api.jsx'
import { useLoad } from './useLoad.js'
import { usePhaseTwoAction } from './usePhaseTwoAction.js'
import { Ranking } from './Results.jsx'
import PageHeader from './PageHeader.jsx'
import LoadState from './LoadState.jsx'
import { Input } from './AceInput.jsx'
import { Label } from './AceLabel.jsx'

const load = () => api.get('/admin/appeals')

function Review({ item, reload }) {
  const action = usePhaseTwoAction()
  const [decision, setDecision] = useState('Rejected')
  function submit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const body = { decision, version: item.current.version, reasons: fields.get('reasons') }
    if (decision === 'Accepted') body.certifiedScore = Number(fields.get('score'))
    action.run('put', '/admin/appeals/' + item._id + '/ruling', body, reload)
  }
  return <article className="card stack">
    <h2 className="card__title">{item.event.title} · {item.current.teamName}</h2>
    <p>{item.criterion}: {item.grounds}</p>
    {item.ruling ? <p>{item.ruling.decision} · {item.ruling.reasons} · Reviewed version {item.ruling.reviewedVersion}</p> : <>
      <h3>Review version {item.current.version}</h3>
      <p>Disputed average: {item.current.disputedSum}/3 ({item.current.averages[item.criterion]})</p>
      <Ranking rows={item.current.rows} />
      <form className="form" onSubmit={submit}>
        <div className="field"><Label htmlFor={'decision-' + item._id}>Decision</Label>
          <select id={'decision-' + item._id} value={decision} onChange={e => setDecision(e.target.value)}>
            <option value="Rejected">Reject</option><option value="Accepted">Accept</option>
          </select>
        </div>
        {decision === 'Accepted' && <div className="field"><Label htmlFor={'score-' + item._id}>Certified score</Label>
          <Input id={'score-' + item._id} name="score" type="number" min="0" max="100" step="1" required />
        </div>}
        <div className="field"><Label htmlFor={'reasons-' + item._id}>Ruling reasons</Label>
          <textarea name="reasons" id={'reasons-' + item._id} required />
        </div>
        <div className="actions">
          <button className="button button--primary" disabled={action.busy}>Record ruling</button>
          <button className="button button--secondary" type="button" onClick={reload}>Load current ranking</button>
        </div>
        {action.message && <p className="banner banner--error" role="alert">{action.message}</p>}
      </form>
    </>}
  </article>
}

export default function AppealReview() {
  const { data, loading, error, reload } = useLoad(load, 'Could not load appeals.')
  return <section className="stack">
    <PageHeader eyebrow="Administrator" title="Appeal Review" />
    <LoadState loading={loading} error={error} onRetry={reload} />
    {data?.items.length === 0 && <p className="empty">No appeals have been filed.</p>}
    {data?.items.map(item => <Review key={item._id + ':' + item.current.version} item={item} reload={reload} />)}
  </section>
}
