import { Link } from 'react-router-dom'
import StateBadge from './StateBadge.jsx'
import { formatEventTime } from './time.js'
import { formatFee } from './format.js'

// One published event as a card. The title links to Event Details and the whole card
// is clickable. Shows code, title, format, fee, closing time and state.
function EventCard({ event, headingLevel = 3 }) {
  const Heading = `h${headingLevel}`
  return (
    <article className="event-card" aria-labelledby={`event-${event.code}-title`}>
      <div className="event-card__top">
        <span className="event-card__code">{event.code}</span>
        <StateBadge state={event.state} />
      </div>
      <Heading className="event-card__title" id={`event-${event.code}-title`}>
        <Link to={`/events/${encodeURIComponent(event.code)}`}>{event.title}</Link>
      </Heading>
      <dl className="event-card__meta">
        <div><dt>Format</dt><dd>{event.format}</dd></div>
        <div><dt>Entry Fee</dt><dd className="mono">{formatFee(event.fee)}</dd></div>
        <div><dt>Closing Time</dt><dd className="mono">{formatEventTime(event.closingMinute)} PKT</dd></div>
      </dl>
      <span className="event-card__cta" aria-hidden="true">→</span>
    </article>
  )
}

// Placeholder cards shown while the first results load.
export function EventCardSkeletons({ count = 6 }) {
  return (
    <ul className="event-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <li key={index}>
          <div className="event-card event-card--skeleton">
            <span className="skeleton skeleton--line skeleton--short" />
            <span className="skeleton skeleton--title" />
            <span className="skeleton skeleton--line" />
            <span className="skeleton skeleton--line skeleton--short" />
          </div>
        </li>
      ))}
    </ul>
  )
}

export default EventCard
