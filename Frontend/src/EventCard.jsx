import { Link } from 'react-router-dom'
import { IconArrowRight, IconClockHour4, IconCoins, IconTools, IconTrophy } from '@tabler/icons-react'
import { LineField, toneOf } from './LineField.jsx'
import StateBadge from './StateBadge.jsx'
import { formatEventTime } from './time.js'
import { formatFee } from './format.js'

// One published event as a card. The title links to Event Details and the whole card
// is clickable. Shows code, title, format, fee, closing time and state. The cover drawing
// is made from the event code, so every event keeps its own artwork.
function EventCard({ event, headingLevel = 3 }) {
  const FormatIcon = event.format === 'Competition' ? IconTrophy : IconTools
  const Heading = `h${headingLevel}`
  return (
    <article className="event-card" data-tone={toneOf(event.code)} aria-labelledby={`event-${event.code}-title`}>
      <div className="event-card__cover">
        <LineField seed={event.code} />
        <span className="event-card__emblem" aria-hidden="true"><FormatIcon size={26} stroke={1.5} /></span>
        <div className="event-card__top">
          <span className="event-card__code">{event.code}</span>
          <StateBadge state={event.state} />
        </div>
      </div>
      <Heading className="event-card__title" id={`event-${event.code}-title`}>
        <Link to={`/events/${encodeURIComponent(event.code)}`}>{event.title}</Link>
      </Heading>
      <dl className="event-card__meta">
        <div><dt><FormatIcon size={15} stroke={1.75} aria-hidden="true" />Format</dt><dd>{event.format}</dd></div>
        <div><dt><IconCoins size={15} stroke={1.75} aria-hidden="true" />Entry Fee</dt><dd className="mono">{formatFee(event.fee)}</dd></div>
        <div><dt><IconClockHour4 size={15} stroke={1.75} aria-hidden="true" />Closing Time</dt><dd className="mono">{formatEventTime(event.closingMinute)} PKT</dd></div>
      </dl>
      <span className="event-card__cta" aria-hidden="true"><IconArrowRight size={20} stroke={1.75} /></span>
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
