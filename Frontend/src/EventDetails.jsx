import { useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getEvent } from './api.jsx'
import EmptyState from './EmptyState.jsx'
import LoadState from './LoadState.jsx'
import PageHeader from './PageHeader.jsx'
import StateBadge from './StateBadge.jsx'
import SessionTime from './SessionTime.jsx'
import { formatCapacity, formatFee } from './format.js'
import { formatEventTime } from './time.js'
import { useLoad } from './useLoad.js'
import { CardGlow } from './GlowingEffect.jsx'

const STATE_NOTES = {
  Upcoming: 'Registration has not opened yet at the current festival time.',
  Open: 'Registration is open at the current festival time.',
  Closed: 'Registration has closed at the current festival time.',
  Canceled: 'This event was canceled and will not take place.',
}

// How far the stored festival clock is through the registration window (0 to 1).
function windowProgress(event, clockMinute) {
  if (clockMinute === null || clockMinute === undefined) return 0
  const span = event.closingMinute - event.openingMinute
  return Math.min(1, Math.max(0, (clockMinute - event.openingMinute) / span))
}

// Event Details: every public field of one published event, its organizer's name and
// its current registration state. Drafts and unknown codes are not found.
function EventDetails() {
  const { code } = useParams()
  const loader = useCallback(() => getEvent(code), [code])
  const { data, error, loading, reload } = useLoad(loader, 'Could not load this event.')
  const event = data?.event
  const notFound = error && error.endsWith('was not found.')

  return (
    <section aria-labelledby="page-heading">
      <PageHeader title="Event Details" top={(
        <ol className="breadcrumb" aria-label="Breadcrumb">
          <li><Link to="/events">Events</Link></li>
          <li><span aria-current="page">{code}</span></li>
        </ol>
      )}>
        {event && (
          <>
            <p className="page-header__title">{event.title}</p>
            <div className="page-header__meta">
              <StateBadge state={event.state} />
              <span className="mono">{event.code}</span>
              <span aria-hidden="true">·</span>
              <span>{event.format}</span>
            </div>
          </>
        )}
      </PageHeader>

      {notFound ? (
        <EmptyState title="Event not found" action={<Link className="button button--primary" to="/events">Browse Events</Link>}>
          {error} It may not be published.
        </EmptyState>
      ) : (
        <LoadState loading={loading && !data} error={error} onRetry={reload} />
      )}

      {event && (
        <div className="detail-layout">
          <article className="card card--glow" aria-labelledby="description-heading">
            <CardGlow />
            <h2 id="description-heading" className="card__title">Description</h2>
            <p className="prose">{event.description}</p>
            <p className="card__footer">
              Organized by <strong>{event.organizer}</strong>
            </p>
          </article>

          <aside className="detail-layout__aside" aria-labelledby="registration-heading">
            <div className="card card--glow">
              <CardGlow />
              <h2 id="registration-heading" className="card__title">Registration</h2>
              <dl className="facts">
                <div><dt>Code</dt><dd className="mono">{event.code}</dd></div>
                <div><dt>Title</dt><dd>{event.title}</dd></div>
                <div><dt>Format</dt><dd>{event.format}</dd></div>
                <div><dt>Capacity</dt><dd>{formatCapacity(event.capacity, event.entryUnit)}</dd></div>
                {data.remainingPlaces !== undefined && <div><dt>Remaining places</dt><dd>{data.remainingPlaces} {event.entryUnit}</dd></div>}
                <div><dt>Session</dt><dd>{event.state === 'Canceled' ? 'Canceled' : <SessionTime allocation={data.allocation} />}</dd></div>
                <div><dt>Entry Fee</dt><dd className="mono">{formatFee(event.fee)} per entry</dd></div>
                <div><dt>Opening Time</dt><dd className="mono">{formatEventTime(event.openingMinute)} PKT</dd></div>
                <div><dt>Closing Time</dt><dd className="mono">{formatEventTime(event.closingMinute)} PKT</dd></div>
                <div><dt>Organizer</dt><dd>{event.organizer}</dd></div>
                <div><dt>State</dt><dd><StateBadge state={event.state} /></dd></div>
              </dl>
              <div className="window" aria-hidden="true">
                <div className="window__track">
                  <span className="window__fill" style={{ width: `${windowProgress(event, data.clockMinute) * 100}%` }} />
                </div>
                <div className="window__ends"><span>Opens</span><span>Closes</span></div>
              </div>
              <p className="field__hint">{STATE_NOTES[event.state]} Times are Pakistan time.</p>
              <div className="actions">
                <Link className="button button--secondary" to="/events"><span aria-hidden="true">←</span> Events</Link>
                {event.state === 'Open' && <Link className="button button--secondary" to={'/participant/entries#event-' + event.code}>Registration options</Link>}
              </div>
            </div>
          </aside>
        </div>
      )}
    </section>
  )
}

export default EventDetails
