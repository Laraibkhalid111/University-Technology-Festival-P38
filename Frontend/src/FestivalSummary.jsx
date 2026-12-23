import FestivalClock from './FestivalClock.jsx'
import { formatDay } from './time.js'
import { CardGlow } from './GlowingEffect.jsx'

// Festival title, the three festival days and the stored clock, for the dashboards.
function FestivalSummary({ festival }) {
  if (!festival) {
    return <p className="empty">The festival has not been configured yet.</p>
  }
  return (
    <div className="festival-summary">
      <FestivalClock festival={festival} />
      <section className="card card--glow" aria-labelledby="festival-heading">
        <CardGlow />
        <h2 id="festival-heading" className="card__title">{festival.title}</h2>
        <dl className="details">
          <dt>Profile ID</dt><dd className="mono">{festival.profileId}</dd>
          <dt>Festival dates</dt>
          <dd>
            <ol className="day-list">
              {festival.days.map((day) => <li key={day}><time dateTime={day}>{formatDay(day)}</time></li>)}
            </ol>
          </dd>
        </dl>
      </section>
    </div>
  )
}

export default FestivalSummary
