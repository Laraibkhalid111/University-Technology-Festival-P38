import { useState } from 'react'
import { IconBell } from '@tabler/icons-react'
import { api, getErrorMessage } from './api.jsx'
import { useLoad } from './useLoad.js'
import PageHeader from './PageHeader.jsx'
import LoadState from './LoadState.jsx'
import { formatEventTime } from './time.js'

const load = () => api.get('/participant/teams')

export function NoticeList({ data, mark, disabled }) {
  return <section className="section stack">
    <h2 className="section-title">Notices <span aria-live="polite">({data.unread} unread)</span></h2>
    {!data.notices.length && <p className="empty">No notices yet.</p>}
    {data.notices.map(n => <article className={'card notice' + (n.read ? '' : ' notice--unread')} key={n._id}>
      <span className="icon-tile" aria-hidden="true"><IconBell size={20} stroke={1.6} /></span>
      <div className="notice__body">
        <h3 className="card__title"><code>{n.code}</code> · {n.action}{n.teamName && ' · ' + n.teamName}</h3>
        <p><code>{formatEventTime(n.minute)} PKT</code></p>
        {n.entry && <p>Entry <code>{n.entry}</code></p>}
        {n.reason && <p>Withdrawal reason: {n.reason}</p>}
      </div>
      {n.read ? <p>Read</p> : <button className="button button--secondary" disabled={disabled}
        onClick={() => mark(n._id)}>Mark as read</button>}
    </article>)}
  </section>
}

export default function Notices() {
  const { data, loading, error, reload } = useLoad(load, 'Could not load notices.')
  const [failure, setFailure] = useState('')
  const [busy, setBusy] = useState(false)
  async function mark(id) {
    setBusy(true)
    setFailure('')
    try {
      await api.patch('/participant/teams/notices/' + id + '/read')
      reload()
    } catch (err) {
      setFailure(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  return <section className="team-view" aria-labelledby="page-heading">
    <PageHeader eyebrow="Participant" title="Notification centre" />
    <LoadState loading={loading} error={error} onRetry={reload} />
    {failure && <p className="banner banner--error" role="alert">{failure}</p>}
    {data && <NoticeList data={data} mark={mark} disabled={busy || loading} />}
  </section>
}
