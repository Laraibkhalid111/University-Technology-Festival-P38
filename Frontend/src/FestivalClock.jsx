import { formatClock } from './time.js'

// The stored festival clock, in Pakistan time. Shown on Home and every dashboard.
function FestivalClock({ festival, headingLevel = 2 }) {
  const Heading = `h${headingLevel}`
  const { date, time } = formatClock(festival.clockMinute)
  return (
    <section className="clock" aria-labelledby="festival-clock-heading">
      <Heading id="festival-clock-heading" className="clock__label">Festival Clock</Heading>
      <p className="clock__value">
        <time dateTime={`${festival.clock}+05:00`}>
          <span className="clock__time mono">{time}</span>
          <span className="clock__zone">PKT</span>
          <span className="clock__date">{date}</span>
        </time>
      </p>
      <p className="clock__note">Pakistan time. Changes only when the administrator selects Advance Clock.</p>
    </section>
  )
}

export default FestivalClock
