import { NoticeList } from './Notices.jsx'
import { useState } from 'react'
import { api, getErrorMessage } from './api.jsx'
import PageHeader from './PageHeader.jsx'
import LoadState from './LoadState.jsx'
import { useLoad } from './useLoad.js'
import { formatEventTime } from './time.js'
import { Input } from './AceInput.jsx'
import { Label } from './AceLabel.jsx'

const base = '/participant/teams'
const load = () => api.get(base)
const date = minute => <code>{formatEventTime(minute)} PKT</code>

export default function Teams() {
  const { data, loading, error, reload } = useLoad(load, 'Could not load teams.')
  const [failure, setFailure] = useState('')
  const [busy, setBusy] = useState(false)

  const [success, setSuccess] = useState('')

  async function act(path, body, method = 'post') {
    setBusy(true)
    setFailure('')
    setSuccess('')
    try {
      const response = await api[method](base + path, body)
      setSuccess(response?.data?.outcome || 'Changes saved.')
      reload()
    } catch (err) {
      setFailure(getErrorMessage(err))
      reload()
    } finally {
      setBusy(false)
    }
  }

  const submit = path => event => {
    event.preventDefault()
    act(path, Object.fromEntries(new FormData(event.currentTarget)))
  }
  const button = (label, path, body, method) => (
    <button type="button" className="button button--secondary" disabled={busy || loading}
      onClick={() => act(path, body, method)}>{label}</button>
  )
  const isOpen = code => data.open.some(event => event.code === code)
  const available = data?.open.filter(e => !data.teams.some(t => t.code === e.code))

  return <section className="team-view" aria-labelledby="page-heading">
    <PageHeader eyebrow="Participant" title="Teams" lead="Manage your competition rosters and invitations." />
    <LoadState loading={loading} error={error} onRetry={reload} />
    {failure && <p className="banner banner--error" role="alert">{failure}</p>}
    {success && <p className="banner banner--success" role="status">{success}</p>}
    {data && <>
      <section className="card">
        <h2 className="card__title">Form a team</h2>
        {available.length ? <form onSubmit={submit('')} className="field">
          <Label htmlFor="competition">Open competition</Label>
          <select name="code" id="competition">{available.map(e =>
            <option key={e.code} value={e.code}>{e.code} · {e.title}</option>)}</select>
          <Label htmlFor="team-name">Team name</Label>
          <Input id="team-name" name="name" required />
          <button className="button button--primary" disabled={busy || loading}>Create team</button>
        </form> : <p>{data.open.length ? 'You already belong to a team in every open competition.' : 'No competitions are open.'}</p>}
      </section>
      <h2 className="section-title">My teams</h2>
      {!data.teams.length && <p className="empty">You have not joined a team.</p>}
      {data.teams.map(t => {
        const captain = t.captain === data.actor
        const editable = isOpen(t.code) && t.status === 'Unregistered'
        return <article className="card" key={t._id}>
          <h3 className="card__title"><code>{t.code}</code> · {t.name}</h3>
          <p>{t.status} · {t.members.length}/5 members · {t.status !== 'Unregistered' ? 'Roster locked' : 'Roster unlocked'}
            {!isOpen(t.code) && ' · Registration closed'}</p>
          {captain && editable && t.members.length >= 3 && t.members.length <= 5 &&
            <a className="button button--primary" href={'/participant/entries#event-' + t.code}>Register team</a>}
          {t.members.map(m => <div className="actions" key={m._id}>{m.name}
            {m._id === t.captain ? ' (Captain)' : captain && editable &&
              button('Transfer captaincy', '/' + t._id + '/transfer', { member: m._id })}
          </div>)}
          <h4>Outstanding invitations ({t.pending.length})</h4>
          {t.pending.map(i => <div className="actions" key={i._id}>{i.recipient.name}
            {captain && editable && button('Revoke', '/invitations/' + i._id + '/revoke')}
          </div>)}
          {editable && (captain ? <form className="field" onSubmit={submit('/' + t._id + '/invite')}>
            <Label htmlFor={t._id}>Participant email</Label>
            <Input required type="email" id={t._id} name="email" />
            <button className="button button--primary" disabled={busy || loading}>Invite</button>
          </form> : button('Leave team', '/' + t._id + '/leave'))}
        </article>
      })}
      {['received', 'sent'].map(direction => <section className="section" key={direction}>
        <h2 className="section-title">Invitations {direction}</h2>
        {!data[direction].length && <p className="empty">No invitations {direction}.</p>}
        {data[direction].map(i => <article className="card" key={i._id}>
          <h3><code>{i.code}</code> · {i.teamName} · {i.outcome}</h3>
          <p>From {i.sender.email} to {i.recipient.email}</p>
          <p>Sent {date(i.minute)} {i.resolvedMinute != null && <> · Resolved {date(i.resolvedMinute)}</>}</p>
          {direction === 'received' && i.outcome === 'Pending' && isOpen(i.code) &&
            <div className="actions">{button('Accept', '/invitations/' + i._id + '/accept')}
              {button('Decline', '/invitations/' + i._id + '/decline')}</div>}
        </article>)}
      </section>)}
      <NoticeList data={data} disabled={busy || loading} mark={id => act('/notices/' + id + '/read', {}, 'patch')} />
    </>}
  </section>
}
