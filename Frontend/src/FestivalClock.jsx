import { LineField } from './LineField.jsx'
import { formatClock } from './time.js'

// The dial shows the same stored time as the digits. It never reads the browser's clock.
function Dial({ time }) {
  const [hours, minutes] = time.split(':').map(Number)
  return (
    <svg className="clock__dial" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="47" />
      {Array.from({ length: 12 }, (_, tick) => (
        <line key={tick} x1="50" y1="8" x2="50" y2={tick % 3 ? 11 : 15} transform={`rotate(${tick * 30} 50 50)`} />
      ))}
      <line className="clock__hand" x1="50" y1="50" x2="50" y2="28" transform={`rotate(${(hours % 12) * 30 + minutes / 2} 50 50)`} />
      <line className="clock__hand clock__hand--minute" x1="50" y1="50" x2="50" y2="17" transform={`rotate(${minutes * 6} 50 50)`} />
      <circle className="clock__pin" cx="50" cy="50" r="2.5" />
    </svg>
  )
}

// The stored festival clock, in Pakistan time. Shown on Home and every dashboard.
function FestivalClock({ festival, headingLevel = 2 }) {
  const Heading = `h${headingLevel}`
  const { date, time } = formatClock(festival.clockMinute)
  return (
    <section className="clock" aria-labelledby="festival-clock-heading">
      <LineField seed="clock" lines={36} />
      <Heading id="festival-clock-heading" className="clock__label">Festival Clock</Heading>
      <p className="clock__value">
        <time dateTime={`${festival.clock}+05:00`}>
          <span className="clock__time mono">{time}</span>
          <span className="clock__zone">PKT</span>
          <span className="clock__date">{date}</span>
        </time>
      </p>
      <Dial time={time} />
      <p className="clock__note">Pakistan time. Changes only when the administrator selects Advance Clock.</p>
    </section>
  )
}

export default FestivalClock
