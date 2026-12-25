import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { IconCalendarTime } from '@tabler/icons-react'
import { api, getErrorMessage } from './api.jsx'
import { useLoad } from './useLoad.js'
import { useIdempotentWrite } from './useIdempotentWrite.js'
import PageHeader from './PageHeader.jsx'
import LoadState from './LoadState.jsx'
import SessionTime from './SessionTime.jsx'
import { Input } from './AceInput.jsx'
import { Label } from './AceLabel.jsx'

function ScheduleForm({ schedule, save, busy }) {
  const allocation = schedule.allocation
  const competition = schedule.format === 'Competition'
  const [judges, setJudges] = useState(schedule.judgeIds)
  function onSubmit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const payload = { version: schedule.version }
    if (event.nativeEvent.submitter?.value !== 'judges') {
      const { venueId, day, start, end } = Object.fromEntries(fields)
      payload.allocation = { venueId, day, start, end }
    }
    if (competition && !schedule.judgesLocked) payload.judgeIds = judges
    save(payload)
  }
  function toggleJudge(id) {
    setJudges(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id])
  }
  return <form className="form stack" onSubmit={onSubmit}>
    <fieldset className="stack" disabled={busy}>
      <legend>Session</legend>
      <p>Current allocation: <SessionTime allocation={allocation} /></p>
      <p>The venue must seat at least {schedule.requiredSeats}. Times are Pakistan time.</p>
      <div className="field"><Label htmlFor="schedule-venue">Venue</Label>
        <select id="schedule-venue" name="venueId" required defaultValue={allocation?.venueId ?? ''}>
          <option value="">Select venue</option>
          {schedule.venues.map(venue => <option key={venue.id} value={venue.id}>{venue.name} ({venue.code}) · {venue.seats} seats</option>)}
        </select>
      </div>
      <div className="field"><Label htmlFor="schedule-day">Festival day</Label>
        <select id="schedule-day" name="day" required defaultValue={allocation?.day ?? ''}>
          <option value="">Select day</option>
          {schedule.days.map(day => <option key={day}>{day}</option>)}
        </select>
      </div>
      <div className="field"><Label htmlFor="schedule-start">Start time</Label>
        <Input id="schedule-start" name="start" type="time" min="09:00" max="18:00" step="1800" required defaultValue={allocation?.start} />
      </div>
      <div className="field"><Label htmlFor="schedule-end">End time</Label>
        <Input id="schedule-end" name="end" type="time" min="09:00" max="18:00" step="1800" required defaultValue={allocation?.end} />
      </div>
    </fieldset>
    {competition && <fieldset className="stack" disabled={busy || schedule.judgesLocked}>
      <legend>Assigned judges</legend>
      <p>{schedule.judgesLocked ? 'Judge assignments are locked after the first submitted evaluation.' : 'Select three distinct judges to schedule a competition.'}</p>
      {schedule.judges.map(judge => <Label key={judge.id}>
        <input type="checkbox" checked={judges.includes(judge.id)} onChange={() => toggleJudge(judge.id)}
          disabled={judges.length === 3 && !judges.includes(judge.id)} /> {judge.name}
      </Label>)}
    </fieldset>}
    <div className="actions">
      <button className="button button--primary" disabled={busy}>{allocation ? 'Save allocation' : 'Allocate event'}</button>
      {competition && !schedule.judgesLocked && <button className="button button--secondary" disabled={busy} value="judges" formNoValidate>
        Save judges only
      </button>}
    </div>
  </form>
}

export default function Schedule() {
  const { code } = useParams()
  const path = '/organizer/events/' + encodeURIComponent(code) + '/schedule'
  const load = useCallback(() => api.get(path), [path])
  const { data, loading, error, reload, setData } = useLoad(load, 'Could not load the allocation.')
  const send = useIdempotentWrite()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  async function save(payload) {
    setBusy(true)
    setResult(null)
    try {
      const { data: updated } = await send('put', path, payload)
      setData(current => ({ ...current, ...updated }))
      setResult({ message: 'Schedule saved.' })
    } catch (failure) {
      const details = failure.response?.data?.details
      setResult({ message: getErrorMessage(failure), error: true, details })
    } finally {
      setBusy(false)
    }
  }
  return <section className="stack">
    <PageHeader title={'Schedule ' + code} eyebrow="Organizer" icon={IconCalendarTime} />
    <div className="actions"><Link className="button button--secondary" to="/organizer/events">Manage Events</Link></div>
    <LoadState loading={loading} error={error} onRetry={reload} />
    {result && <div role={result.error ? 'alert' : 'status'} className={'banner banner--' + (result.error ? 'error' : 'success')}>
      <p>{result.message}</p>
      {!!result.details?.conflicts?.length && <ul>{result.details.conflicts.map(record =>
        <li key={record.event}><code>{record.event}</code>: {record.kinds.join(', ')}</li>)}</ul>}
      {result.details?.code === 'OBSOLETE_ALLOCATION' && <>
        <p>Current: <SessionTime allocation={result.details.current.allocation} /></p>
        <button className="button button--secondary" type="button" disabled={loading}
          onClick={() => { setResult(null); reload() }}>Load current allocation</button>
      </>}
    </div>}
    {data && <div className="card">
      <ScheduleForm key={code + ':' + data.version} schedule={data} save={save}
        busy={busy || loading || result?.details?.code === 'OBSOLETE_ALLOCATION'} />
    </div>}
  </section>
}
