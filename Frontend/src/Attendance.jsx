import { useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import { IconListCheck } from '@tabler/icons-react'
import { api } from './api.jsx'
import { useLoad } from './useLoad.js'
import { usePhaseTwoAction } from './usePhaseTwoAction.js'
import PageHeader from './PageHeader.jsx'
import LoadState from './LoadState.jsx'
import { Label } from './AceLabel.jsx'

export default function Attendance() {
  const { code } = useParams()
  const path = '/organizer/events/' + encodeURIComponent(code) + '/attendance'
  const load = useCallback(() => api.get(path), [path])
  const { data, error, loading, reload, setData } = useLoad(load, 'Could not load attendance.')
  const action = usePhaseTwoAction()
  const attendance = data?.attendance
  const final = attendance?.finalizedMinute != null
  const save = (name, body = {}) => action.run('post', path + '/' + name, body, setData)
  return <section className="stack">
    <PageHeader eyebrow="Organizer" icon={IconListCheck} title={'Attendance · ' + code} />
    <div className="actions"><Link className="button button--secondary" to={'/organizer/events/' + code + '/entries'}>Event entries</Link></div>
    <LoadState error={error} loading={loading} onRetry={reload} />
    {action.message && <p className="banner banner--error" role="alert">{action.message}</p>}
    {data && !attendance && <div className="card stack">
      <p>Attendance can open after registration closes for a scheduled event. This locks the venue, session and roster.</p>
      <div className="actions"><button className="button button--primary" disabled={!data.canOpen || action.busy}
        onClick={() => save('open')}>Open attendance</button></div>
    </div>}
    {attendance && <>
      <p role="status">{final ? 'Attendance finalized.' : 'Attendance open. Venue, session and roster are fixed.'}</p>
      {attendance.roster.map(entry => <article className="card stack" key={entry.entryId}>
        <h2 className="card__title">{entry.teamName || entry.members[0]?.name}</h2>
        <p>{entry.settled ? 'Fully settled' : 'Unsettled: members cannot be marked present.'}</p>
        {entry.members.map(member => <div className="field" key={member.user}>
          <Label htmlFor={'attendee-' + member.user}>{member.name}{member.user === entry.captain ? ' (Captain)' : ''}</Label>
          <select id={'attendee-' + member.user} value={member.decision ?? ''} disabled={final || action.busy}
            onChange={event => save('record', { member: member.user, decision: event.target.value })}>
            <option value="" disabled>Not recorded</option>
            <option disabled={!entry.settled}>Present</option><option>Absent</option>
          </select>
        </div>)}
        {entry.eligibility && <p>{entry.eligibility.qualified ? 'Qualified' : entry.eligibility.reasons.join(' ')}</p>}
      </article>)}
      {!final && <div className="actions"><button className="button button--primary" disabled={action.busy}
        onClick={() => save('finalize')}>Finalize attendance</button></div>}
    </>}
  </section>
}
