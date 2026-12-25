import { Link, useSearchParams } from 'react-router-dom'
import { IconClockHour4, IconMapPin, IconTicket } from '@tabler/icons-react'
import { api } from './api.jsx'
import { useLoad } from './useLoad.js'
import PageHeader from './PageHeader.jsx'
import LoadState from './LoadState.jsx'
import { formatCapacity } from './format.js'
import { formatDay } from './time.js'
import StateBadge from './StateBadge.jsx'
import { Label } from './AceLabel.jsx'

const load = () => api.get('/program')

function ProgramItems({ items }) {
  if (!items.length) return <p className="empty empty--row">No events here yet.</p>
  return <div className="agenda">{items.map(item => (
    <article className="agenda__item reveal" key={item.code}>
      <p className="agenda__time">{item.allocation && item.state !== 'Canceled'
        ? <><IconClockHour4 size={18} stroke={1.6} aria-hidden="true" />{item.allocation.start}–{item.allocation.end} PKT</> : 'Unscheduled'}</p>
      <h3 className="agenda__title"><Link to={'/events/' + encodeURIComponent(item.code)}>
        <code>{item.code}</code> · {item.title}
      </Link></h3>
      {item.state !== 'Canceled' && <>
        {item.allocation && <p className="agenda__fact"><IconMapPin size={18} stroke={1.6} aria-hidden="true" />{item.allocation.venue.name}</p>}
        <p className="agenda__fact"><IconTicket size={18} stroke={1.6} aria-hidden="true" />{formatCapacity(item.remainingPlaces, item.entryUnit)} remaining</p>
      </>}
      <p className="agenda__state"><StateBadge state={item.state} /></p>
    </article>
  ))}</div>
}

export default function Program() {
  const { data, error, loading, reload } = useLoad(load, 'Could not load the festival program.')
  const [params, setParams] = useSearchParams()
  const day = params.get('day') ?? ''
  const venue = params.get('venue') ?? ''
  const items = data?.items ?? []
  const days = data?.festival?.days ?? []
  const venues = Array.from(new Map(items.filter(item => item.allocation)
    .map(item => [item.allocation.venue.code, item.allocation.venue])).values())
    .sort((a, b) => a.code.localeCompare(b.code))
  function choose(key, value) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }
  return <section className="stack program">
    <PageHeader eyebrow="Three days" title="Festival Program" lead="Every session by festival day and venue, with the places that are still left." />
    <LoadState loading={loading} error={error} onRetry={reload} />
    {data && !data.festival && <p className="empty">No festival dates have been configured yet.</p>}
    {!!days.length && <>
      <div className="card toolbar toolbar--card">
        <div className="field"><Label htmlFor="program-day">Festival day</Label>
          <select id="program-day" value={day} onChange={event => choose('day', event.target.value)}>
            <option value="">All days</option>
            {days.map(date => <option key={date} value={date}>{formatDay(date)}</option>)}
          </select>
        </div>
        <div className="field"><Label htmlFor="program-venue">Venue</Label>
          <select id="program-venue" value={venue} onChange={event => choose('venue', event.target.value)}>
            <option value="">All venues</option>
            {venues.map(item => <option value={item.code} key={item.code}>{item.name} ({item.code})</option>)}
          </select>
        </div>
      </div>
      {days.filter(date => !day || date === day).map(date => (
        <section className="section stack" key={date}>
          <h2 className="section-title"><time dateTime={date}>{formatDay(date)}</time></h2>
          <ProgramItems items={items.filter(item => item.allocation?.day === date &&
            (!venue || item.allocation.venue.code === venue))
            .sort((a, b) => a.allocation.start.localeCompare(b.allocation.start) || a.code.localeCompare(b.code))} />
        </section>
      ))}
      <section className="section stack">
        <h2 className="section-title">Unscheduled events</h2>
        <ProgramItems items={items.filter(item => !item.allocation && item.state !== 'Canceled')} />
      </section>
      {items.some(item => item.state === 'Canceled') && <section className="section stack">
        <h2 className="section-title">Canceled events</h2>
        <ProgramItems items={items.filter(item => item.state === 'Canceled')} />
      </section>}
    </>}
  </section>
}
