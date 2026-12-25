import { IconPlus } from '@tabler/icons-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getErrorMessage, getOrganizerEvents, submitCreateEvent } from './api.jsx'
import EventEditor from './EventEditor.jsx'
import EventForm from './EventForm.jsx'
import PageHeader from './PageHeader.jsx'
import StateBadge from './StateBadge.jsx'
import { formatEventTime } from './time.js'
import { Input } from './AceInput.jsx'
import { Label } from './AceLabel.jsx'

// Manage Events: the organizer's own events, searched by title or code, with Create
// Event, Save, Publish and Unpublish. Search and the open event live in the URL, so a
// refresh keeps them.
function ManageEvents() {
  const [searchParams, setSearchParams] = useSearchParams()
  const q = searchParams.get('q') ?? ''
  const openCode = searchParams.get('event') ?? ''
  const creating = searchParams.get('create') === '1'
  const [result, setResult] = useState({ status: 'loading', items: [], total: 0, festival: null, message: '' })
  const [reloadKey, setReloadKey] = useState(0)
  // The creation message belongs to the new event and disappears once another is opened.
  const [created, setCreated] = useState(null)
  const latestRequest = useRef(0)

  const setParams = useCallback(
    (changes) => {
      const next = new URLSearchParams(searchParams)
      for (const [name, value] of Object.entries(changes)) {
        if (value) next.set(name, value)
        else next.delete(name)
      }
      setSearchParams(next, { replace: true })
    },
    [searchParams, setSearchParams],
  )

  useEffect(() => {
    const requestId = ++latestRequest.current
    const controller = new AbortController()
    setResult((current) => ({ ...current, status: 'loading' }))
    getOrganizerEvents({ q }, controller.signal)
      .then((response) => {
        if (requestId === latestRequest.current) setResult({ status: 'ready', ...response.data, message: '' })
      })
      .catch((error) => {
        if (requestId === latestRequest.current && error.code !== 'ERR_CANCELED') {
          setResult({ status: 'error', items: [], total: 0, festival: null, message: getErrorMessage(error, 'Could not load your events.') })
        }
      })
    return () => controller.abort()
  }, [q, reloadKey])

  const reload = useCallback(() => setReloadKey((key) => key + 1), [])

  async function createEvent(payload) {
    const response = await submitCreateEvent(payload)
    setCreated({ code: response.data.event.code, text: response.data.message })
    reload()
    setParams({ create: '', event: response.data.event.code })
  }

  const linkTo = (code) => {
    const next = new URLSearchParams(searchParams)
    next.delete('create')
    next.set('event', code)
    return { search: `?${next}` }
  }

  const festival = result.festival
  const notConfigured = result.status === 'ready' && !festival

  return (
    <section aria-labelledby="page-heading">
      <PageHeader eyebrow="Organizer" title="Manage Events"
        lead="Create drafts, edit them, and publish them when they are ready. Only you can see your drafts." />

      {created && created.code === openCode && <p role="status" className="banner banner--success">{created.text}</p>}
      {notConfigured && <p className="empty">The festival has not been configured yet, so events cannot be created.</p>}

      {creating && festival && (
        <section className="card event-panel" aria-labelledby="create-heading">
          <h2 id="create-heading" className="card__title">Create Event</h2>
          <p className="field__hint">New events are saved as drafts. Publish them separately.</p>
          <EventForm mode="create" firstDate={festival.firstDate} onSubmit={createEvent}
            onCancel={() => setParams({ create: '' })} />
        </section>
      )}

      {openCode && !creating && (
        <EventEditor key={openCode} code={openCode} onChanged={reload} onClose={() => setParams({ event: '' })} />
      )}

      <section className="section" aria-labelledby="events-heading">
        <div className="section-header">
          <h2 id="events-heading">Your events</h2>
          {festival && !creating && (
            <button type="button" className="button button--primary"
              onClick={() => { setCreated(null); setParams({ create: '1', event: '' }) }}>
              <IconPlus size={18} stroke={1.9} aria-hidden="true" />Create Event
            </button>
          )}
        </div>

        <form role="search" className="toolbar toolbar--single" onSubmit={(event) => event.preventDefault()}>
          <div className="field">
            <Label htmlFor="events-search">Search</Label>
            <Input id="events-search" type="search" value={q} aria-describedby="events-search-hint"
              onChange={(event) => setParams({ q: event.target.value })} />
            <p id="events-search-hint" className="field__hint">Title or code</p>
          </div>
        </form>

        <div aria-live="polite">
          {result.status === 'loading' && <p role="status" className="result-count">Loading…</p>}
          {result.status === 'error' && (
            <div role="alert" className="banner banner--error">
              <p>{result.message}</p>
              <button type="button" className="button button--secondary" onClick={reload}>Try again</button>
            </div>
          )}
          {result.status === 'ready' && (
            <p className="result-count">{result.total === 1 ? '1 event found' : `${result.total} events found`}</p>
          )}
        </div>
        {result.status === 'ready' && result.total === 0 && (
          <p className="empty">{q.trim() ? 'None of your events match your search.' : 'You have no events yet. Select Create Event to add a draft.'}</p>
        )}
        {result.items.length > 0 && (
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Your events table">
            <table className="table table--stack">
              <caption className="visually-hidden">Your events</caption>
              <thead>
                <tr>
                  <th scope="col">Code</th><th scope="col">Title</th><th scope="col">Format</th>
                  <th scope="col">State</th><th scope="col">Opening Time</th><th scope="col">Closing Time</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((event) => (
                  <tr key={event.code} aria-current={event.code === openCode ? 'true' : undefined}>
                    <td data-label="Code">
                      <Link className="code-link mono" to={linkTo(event.code)} aria-label={`Open ${event.code}, ${event.title}`}>
                        {event.code}
                      </Link>
                    </td>
                    <td data-label="Title" className="table__wrap">{event.title}
                      <div><Link className="button button--secondary" to={`/organizer/events/${event.code}/entries`}
                        aria-label={`Inspect entries for ${event.code}`}>Inspect entries</Link></div>
                    </td>
                    <td data-label="Format">{event.format}</td>
                    <td data-label="State"><StateBadge state={event.state} /></td>
                    <td data-label="Opening Time" className="mono">{formatEventTime(event.openingMinute)}</td>
                    <td data-label="Closing Time" className="mono">{formatEventTime(event.closingMinute)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  )
}

export default ManageEvents
