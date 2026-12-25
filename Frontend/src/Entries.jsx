import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, getErrorMessage } from './api.jsx'
import { useLoad } from './useLoad.js'
import { formatEventTime } from './time.js'
import PageHeader from './PageHeader.jsx'
import LoadState from './LoadState.jsx'
import SessionTime from './SessionTime.jsx'
import { useIdempotentWrite } from './useIdempotentWrite.js'
import { formatFee } from './format.js'
import { Input } from './AceInput.jsx'
import { Label } from './AceLabel.jsx'

const active = status => ['Confirmed', 'Waiting'].includes(status)
const date = minute => <code>{formatEventTime(minute)} PKT</code>

function Counts({ event }) {
  return <dl className="entry-counts">
    {['capacity', 'occupancy', 'vacancies', 'queueSize'].map((key, index) =>
      <div key={key}><dt>{['Capacity', 'Occupancy', 'Vacancies', 'Queue size'][index]}</dt>
        <dd>{event[key]}</dd></div>)}
  </dl>
}

function Request({ event, actor, run, disabled }) {
  if (event.state !== 'Open' || active(event.status)) return null
  const team = event.team
  if (event.format === 'Competition') {
    if (!team) return <Link className="button button--secondary" to="/participant/teams">Form or join a team</Link>
    if (team.captain !== actor) return <p>Only the captain of {team.name} can submit this team.</p>
    if (team.status !== 'Unregistered') return <p>Roster locked.</p>
    if (team.members.length < 3 || team.members.length > 5) return <p>Team registration requires 3–5 accepted members.</p>
  }
  return <button className="button button--primary" disabled={disabled}
    onClick={() => run('/participant/events/' + event.code + '/entries', team ? { teamId: team._id } : {})}>
    {event.vacancies ? (team ? 'Register team' : 'Request place') : 'Join waiting list'}{team && ' · ' + team.name}
  </button>
}

function EntryGroup({ title, items, confirmed }) {
  return <section className="section stack">
    <h2 className="section-title">{title} ({items.length})</h2>
    {!items.length && <p className="empty">No entries here yet.</p>}
    {items.map(entry => <p className="entry-line" key={entry._id}>
      <Link to={'/events/' + entry.code}><code>{entry.code}</code></Link> · {entry.teamName || 'Workshop'}
      {confirmed && <> · {date(entry.confirmedMinute)}</>}
    </p>)}
  </section>
}

function Record({ entry, canWithdraw, organizer, run, disabled, position }) {
  const reasonId = 'reason-' + entry._id
  function withdraw(event) {
    event.preventDefault()
    run('/entries/' + entry._id + '/withdraw', Object.fromEntries(new FormData(event.currentTarget)))
  }
  return <article className="card stack">
    <h3 className="card__title">{position && '#' + position + ' · '}<code>{entry.code}</code> · {entry.teamName || 'Workshop'} · {entry.status}</h3>
    <dl className="details">
      <dt>Entry ID</dt><dd><code>{entry._id}</code></dd>
      <dt>Original roster</dt><dd>{entry.members.map(m => m.name + (m._id === entry.captain ? ' (Captain)' : '')).join(', ')}</dd>
      <dt>Submitted</dt><dd>{date(entry.submittedMinute)}</dd>
      <dt>Confirmed</dt><dd>{entry.confirmedMinute == null ? 'Not confirmed' : date(entry.confirmedMinute)}</dd>
      {entry.invoice && <>
        <dt>Original fee</dt><dd>{formatFee(entry.invoice.originalFee)}</dd>
        <dt>Discount</dt><dd>{entry.invoice.discountPercent}%</dd>
        <dt>Invoice charge</dt><dd>{formatFee(entry.invoice.charge)}{entry.invoice.settled ? ' · Settled' : ''}</dd>
      </>}
      {entry.reason && <><dt>Withdrawal reason</dt><dd>{entry.reason}</dd></>}
      {entry.blockers && <><dt>Division</dt><dd>{entry.division}</dd>
        <dt>At allowance limit</dt><dd>{entry.blockers.map(m => m.name).join(', ') || 'None'}</dd></>}
    </dl>
    {!organizer && <Link to={'/participant/entries/' + entry._id + '/statement'}>Financial statement</Link>}
    {!organizer && entry.team && <Link to={'/participant/entries/' + entry._id + '/results'}>Competition result</Link>}
    {canWithdraw && <form className="form" onSubmit={withdraw}>
      {organizer && <div className="field"><Label htmlFor={reasonId}>Withdrawal reason</Label>
        <Input id={reasonId} name="reason" required pattern=".*\S.*" /></div>}
      <div className="actions"><button className="button button--secondary" disabled={disabled}>Withdraw</button></div>
    </form>}
  </article>
}

function EntryView({ organizer, code }) {
  const path = organizer ? '/organizer/events/' + encodeURIComponent(code) + '/entries' : '/participant/entries'
  const load = useCallback(() => api.get(path), [path])
  const { data, error, loading, reload } = useLoad(load, 'Could not load registrations.')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const send = useIdempotentWrite()
  useEffect(() => {
    if (data && !result && window.location.hash.startsWith('#event-')) {
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
    }
  }, [data, result])
  async function run(url, body) {
    setBusy(true)
    setResult(null)
    try {
      const { data: entry } = await send('post', url, body)
      setResult({ message: entry.code + ' · ' + entry.status + (entry.status === 'Waiting' ? ' — on the waiting list.' : '') })
    } catch (err) {
      const conflicts = err.response?.data?.details?.conflicts
      setResult({ error: true, message: getErrorMessage(err) + (conflicts?.length
        ? ' Overlaps: ' + conflicts.map(item => item.event).join(', ') + '.' : '') })
    } finally {
      reload()
      setBusy(false)
    }
  }
  const controls = { run, disabled: busy || loading }
  function records(title, items, queue = false) {
    return <section className="section stack">
      <h2 className="section-title">{title} <span aria-live="polite">({items.length})</span></h2>
      {!items.length && <p className="empty">No entries here yet.</p>}
      {items.map((entry, index) => {
        const event = organizer ? data : data.events.find(e => e.code === entry.code)
        const authorized = organizer || (entry.captain ?? entry.members[0]._id) === data.actor
        return <Record key={entry._id} entry={entry} organizer={organizer} position={queue ? index + 1 : null}
          canWithdraw={authorized && active(entry.status) && event?.state === 'Open'} {...controls} />
      })}
    </section>
  }
  return <section className="team-view" aria-labelledby="page-heading">
    <PageHeader eyebrow={organizer ? 'Organizer' : 'Participant'} title={organizer ? 'Event entries' : 'Registrations'}
      lead={organizer ? code : 'Request a place or review your festival entries.'} />
    {organizer && <Link className="button button--secondary" to="/organizer/events">Manage Events</Link>}
    {result && <p role={result.error ? 'alert' : 'status'} className={'banner banner--' + (result.error ? 'error' : 'success')}>{result.message}</p>}
    <LoadState loading={loading} error={error} onRetry={reload} />
    {data && (organizer ? <>
      <div className="actions"><Link className="button button--secondary" to={'/organizer/events/' + code + '/attendance'}>Attendance</Link>
        {data.format === 'Competition' && <Link className="button button--secondary" to={'/organizer/events/' + code + '/results'}>Result Publication</Link>}</div>
      <article className="card"><h2 className="card__title">{data.title} · {data.state}</h2><Counts event={data} /></article>
      {records('Waiting claims', data.claims, true)}
      {records('Other entries', data.entries.filter(e => e.status !== 'Waiting'))}
    </> : <>
      <article className="card"><h2 className="card__title">{data.remainingAllowance} of 4 confirmations remaining</h2>
        <p>Waiting entries do not use your allowance. Closed confirmations still count.</p>
        <div className="actions"><a className="button button--secondary" href="#confirmed">Confirmations ({data.confirmations.length})</a>
          <a className="button button--secondary" href="#history">Entry history</a></div>
      </article>
      <h2 className="section-title">Published events</h2>
      {!data.events.length && <p className="empty">No published events yet.</p>}
      <div className="dashboard-grid">{data.events.map(event =>
        <article className="card stack" id={'event-' + event.code} key={event.code}>
          <h3 className="card__title"><Link to={'/events/' + event.code}><code>{event.code}</code> · {event.title}</Link></h3>
          <p>{event.format} · {event.state} · Your status: <strong>{event.status}</strong></p>
          <Counts event={event} />
          <Request event={event} actor={data.actor} {...controls} />
        </article>)}</div>
      <section className="section stack" id="confirmed">
        <h2 className="section-title">Confirmed sessions</h2>
        {!data.scheduled?.length && <p className="empty">{data.confirmations.length ? 'No scheduled sessions yet.' : 'No confirmed entries yet.'}</p>}
        {data.scheduled?.map(entry => <p className="entry-line" key={entry._id}>
          <Link to={'/events/' + entry.code}><code>{entry.code}</code></Link> · <SessionTime allocation={entry.allocation} />
        </p>)}
      </section>
      <EntryGroup title="Waiting entries" items={data.waiting ?? data.history.filter(entry => entry.status === 'Waiting')} />
      <EntryGroup title="Unscheduled commitments" items={data.unscheduled ?? data.confirmations} confirmed />
      <div id="history">{records('Entry history', data.history)}</div>
    </>)}
  </section>
}

export default function Entries({ organizer = false }) {
  const { code } = useParams()
  return <EntryView key={code} organizer={organizer} code={code} />
}
