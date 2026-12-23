import { useEffect, useRef, useState } from 'react'
import { getAdminEvent, getAdminEvents, getErrorMessage } from './api.jsx'
import StateBadge from './StateBadge.jsx'
import { formatEventTime } from './time.js'
import { Input } from './AceInput.jsx'
import { Label } from './AceLabel.jsx'

const STATES = ['Draft', 'Upcoming', 'Open', 'Closed', 'Canceled']

// Administrator inspection of every event, drafts included. Read-only: nothing here
// changes an event.
function AdminEvents({ refreshKey }) {
  const [q, setQ] = useState('')
  const [state, setState] = useState('')
  const [result, setResult] = useState({ status: 'loading', items: [], total: 0, message: '' })
  const [inspected, setInspected] = useState(null)
  const latestRequest = useRef(0)
  const detailsRef = useRef(null)

  useEffect(() => {
    const requestId = ++latestRequest.current
    const controller = new AbortController()
    setResult((current) => ({ ...current, status: 'loading' }))
    getAdminEvents({ q, state }, controller.signal)
      .then((response) => {
        if (requestId === latestRequest.current) setResult({ status: 'ready', ...response.data, message: '' })
      })
      .catch((error) => {
        if (requestId === latestRequest.current && error.code !== 'ERR_CANCELED') {
          setResult({ status: 'error', items: [], total: 0, message: getErrorMessage(error, 'Could not load events.') })
        }
      })
    return () => controller.abort()
  }, [q, state, refreshKey])

  async function inspect(code) {
    setInspected({ status: 'loading', code })
    try {
      const response = await getAdminEvent(code)
      setInspected({ status: 'ready', code, event: response.data.event })
      requestAnimationFrame(() => detailsRef.current?.focus())
    } catch (error) {
      setInspected({ status: 'error', code, message: getErrorMessage(error, `Could not load ${code}.`) })
    }
  }

  return (
    <section className="section" aria-labelledby="inspection-heading">
      <h2 id="inspection-heading">Event inspection</h2>
      <p className="field__hint">Every event, drafts included. Read-only: only an event's organizer can change it.</p>

      <form role="search" className="toolbar" onSubmit={(event) => event.preventDefault()}>
        <div className="field">
          <Label htmlFor="admin-events-search">Search</Label>
          <Input id="admin-events-search" type="search" value={q} aria-describedby="admin-events-search-hint"
            onChange={(event) => setQ(event.target.value)} />
          <p id="admin-events-search-hint" className="field__hint">Title or code</p>
        </div>
        <div className="field">
          <Label htmlFor="admin-events-state">State</Label>
          <select id="admin-events-state" value={state} onChange={(event) => setState(event.target.value)}>
            <option value="">All states</option>
            {STATES.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
        </div>
      </form>

      {inspected && (
        <section className="card event-panel" aria-labelledby="inspected-heading">
          {inspected.status === 'loading' && <p role="status" className="loading">Loading {inspected.code}…</p>}
          {inspected.status === 'error' && <p role="alert" className="banner banner--error">{inspected.message}</p>}
          {inspected.status === 'ready' && (
            <>
              <header className="event-panel__header">
                <h3 id="inspected-heading" className="card__title" tabIndex={-1} ref={detailsRef}>
                  <span className="mono">{inspected.event.code}</span> <span className="event-panel__title">{inspected.event.title}</span>
                </h3>
                <StateBadge state={inspected.event.state} />
              </header>
              <dl className="details">
                <dt>Code</dt><dd className="mono">{inspected.event.code}</dd>
                <dt>Title</dt><dd>{inspected.event.title}</dd>
                <dt>Description</dt><dd className="details__text">{inspected.event.description}</dd>
                <dt>Organizer</dt><dd>{inspected.event.organizer}</dd>
                <dt>Format</dt><dd>{inspected.event.format}</dd>
                <dt>Capacity</dt><dd><span className="mono">{inspected.event.capacity}</span> {inspected.event.entryUnit}</dd>
                <dt>Entry Fee</dt><dd className="mono">PKR {inspected.event.fee.toLocaleString('en-PK')}</dd>
                <dt>Opening Time</dt><dd className="mono">{formatEventTime(inspected.event.openingMinute)}</dd>
                <dt>Closing Time</dt><dd className="mono">{formatEventTime(inspected.event.closingMinute)}</dd>
                <dt>State</dt><dd>{inspected.event.state}</dd>
              </dl>
            </>
          )}
          <div className="actions">
            <button type="button" className="button button--quiet" onClick={() => setInspected(null)}>Close</button>
          </div>
        </section>
      )}

      <div aria-live="polite">
        {result.status === 'loading' && <p role="status" className="result-count">Loading…</p>}
        {result.status === 'error' && <p role="alert" className="banner banner--error">{result.message}</p>}
        {result.status === 'ready' && (
          <p className="result-count">{result.total === 1 ? '1 event found' : `${result.total} events found`}</p>
        )}
      </div>
      {result.status === 'ready' && result.total === 0 && <p className="empty">No events match.</p>}
      {result.items.length > 0 && (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="All events table">
          <table className="table table--stack">
            <caption className="visually-hidden">All events</caption>
            <thead>
              <tr>
                <th scope="col">Code</th><th scope="col">Title</th><th scope="col">Organizer</th>
                <th scope="col">Format</th><th scope="col">State</th><th scope="col">Closing Time</th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((event) => (
                <tr key={event.code}>
                  <td data-label="Code">
                    <button type="button" className="code-link mono" onClick={() => inspect(event.code)}
                      aria-label={`Inspect ${event.code}, ${event.title}`}>{event.code}</button>
                  </td>
                  <td data-label="Title" className="table__wrap">{event.title}</td>
                  <td data-label="Organizer">{event.organizer}</td>
                  <td data-label="Format">{event.format}</td>
                  <td data-label="State"><StateBadge state={event.state} /></td>
                  <td data-label="Closing Time" className="mono">{formatEventTime(event.closingMinute)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default AdminEvents
