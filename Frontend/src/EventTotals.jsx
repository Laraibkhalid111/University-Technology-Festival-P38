import StateBadge from './StateBadge.jsx'
import { CardGlow } from './GlowingEffect.jsx'

const STATES = ['Draft', 'Upcoming', 'Open', 'Closed']

// Event counts by state, counted by the server from stored records.
function EventTotals({ id, title, counts, children }) {
  return (
    <section className="card card--glow" aria-labelledby={id}>
      <CardGlow />
      <h2 id={id} className="card__title">{title}</h2>
      <dl className="stats">
        {STATES.map((state) => (
          <div className="stat" key={state}>
            <dt className="stat__label"><StateBadge state={state} /></dt>
            <dd className="stat__value">{counts[state]}</dd>
          </div>
        ))}
        <div className="stat stat--total">
          <dt className="stat__label">Total</dt>
          <dd className="stat__value">{counts.total}</dd>
        </div>
      </dl>
      {counts.total > 0 && (
        <div className="split" aria-hidden="true">
          {STATES.filter((state) => counts[state] > 0).map((state) => (
            <span key={state} className={`split__part split__part--${state.toLowerCase()}`} style={{ flexGrow: counts[state] }} />
          ))}
        </div>
      )}
      {children}
    </section>
  )
}

export default EventTotals
