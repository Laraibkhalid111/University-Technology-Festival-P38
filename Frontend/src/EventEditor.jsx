import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  getErrorMessage, getOrganizerEvent, submitPublishEvent, submitUnpublishEvent, submitUpdateEvent,
} from './api.jsx'
import EventForm from './EventForm.jsx'
import StateBadge from './StateBadge.jsx'
import { formatEventTime } from './time.js'

// One owned event: Save, Publish and Unpublish. Every action is decided by the server;
// the result (or the reason for a rejection) is shown here and the list is refreshed.
function EventEditor({ code, onChanged, onClose }) {
  const [load, setLoad] = useState({ status: 'loading', event: null, festival: null, message: '' })
  const [notice, setNotice] = useState(null)
  const [busy, setBusy] = useState(false)
  const headingRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    setLoad({ status: 'loading', event: null, festival: null, message: '' })
    setNotice(null)
    getOrganizerEvent(code, controller.signal)
      .then((response) => {
        setLoad({ status: 'ready', ...response.data, message: '' })
        headingRef.current?.focus()
      })
      .catch((error) => {
        if (error.code !== 'ERR_CANCELED') {
          setLoad({ status: 'error', event: null, festival: null, message: getErrorMessage(error, 'Could not load this event.') })
        }
      })
    return () => controller.abort()
  }, [code])

  function applied(response) {
    setLoad((current) => ({ ...current, event: response.data.event }))
    setNotice({ type: 'success', text: response.data.message })
    onChanged()
  }

  async function save(payload) {
    setNotice(null)
    applied(await submitUpdateEvent(code, payload))
  }

  async function changePublication(action) {
    setBusy(true)
    setNotice(null)
    try {
      applied(await (action === 'publish' ? submitPublishEvent(code) : submitUnpublishEvent(code)))
    } catch (error) {
      setNotice({ type: 'error', text: getErrorMessage(error, 'The event was not changed.') })
    } finally {
      setBusy(false)
    }
  }

  if (load.status === 'loading') return <p role="status" className="loading">Loading event {code}…</p>
  if (load.status === 'error') {
    return (
      <div role="alert" className="banner banner--error">
        <p>{load.message}</p>
        <button type="button" className="button button--secondary" onClick={onClose}>Close</button>
      </div>
    )
  }

  const { event, festival } = load
  const beforeOpening = festival && festival.clockMinute < event.openingMinute

  return (
    <section className="card event-panel" aria-labelledby="event-panel-heading">
      <header className="event-panel__header">
        <h2 id="event-panel-heading" className="card__title" tabIndex={-1} ref={headingRef}>
          <span className="mono">{event.code}</span> <span className="event-panel__title">{event.title}</span>
        </h2>
        <StateBadge state={event.state} />
        <Link to={'/organizer/events/' + code + '/attendance'}>Attendance</Link>
        {event.format === 'Competition' && event.state !== 'Canceled' && <Link to={'/organizer/events/' + code + '/results'}>Result Publication</Link>}
      </header>

      <div aria-live="polite">
        {notice && (
          <p role={notice.type === 'error' ? 'alert' : 'status'} className={`banner banner--${notice.type}`}>{notice.text}</p>
        )}
      </div>

      <div className="event-panel__body">
        {event.state !== 'Canceled' && <EventForm mode="edit" event={event} firstDate={festival?.firstDate} onSubmit={save} onCancel={onClose} />}

        <aside className="publication" aria-labelledby="publication-heading">
          {event.state !== 'Canceled' && <Link className="button button--secondary button--block" to={'/organizer/events/' + encodeURIComponent(code) + '/schedule'}>
            Manage Schedule
          </Link>}
          <h3 id="publication-heading">Publication</h3>
          <dl className="publication__times">
            <dt>Opening Time</dt><dd className="mono">{formatEventTime(event.openingMinute)}</dd>
            <dt>Closing Time</dt><dd className="mono">{formatEventTime(event.closingMinute)}</dd>
          </dl>
          {event.state === 'Draft' && beforeOpening && (
            <>
              <p className="field__hint">Publishing shows the event publicly. The first publication permanently locks the festival dates.</p>
              <button type="button" className="button button--primary button--block" disabled={busy}
                onClick={() => changePublication('publish')}>Publish</button>
            </>
          )}
          {event.state === 'Draft' && !beforeOpening && (
            <p className="field__hint">Its Opening Time has passed on the festival clock. Reschedule it to a later Opening Time to publish it.</p>
          )}
          {event.state === 'Upcoming' && (
            <>
              <p className="field__hint">Unpublishing returns it to Draft and frees its workshop place. Allowed until it opens.</p>
              <button type="button" className="button button--secondary button--block" disabled={busy}
                onClick={() => changePublication('unpublish')}>Unpublish</button>
            </>
          )}
          {(event.state === 'Open' || event.state === 'Closed') && (
            <p className="field__hint">This event has opened, so it can no longer be published or unpublished.</p>
          )}
        </aside>
      </div>
    </section>
  )
}

export default EventEditor
