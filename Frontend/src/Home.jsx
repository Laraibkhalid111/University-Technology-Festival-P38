import { Link } from 'react-router-dom'
import { getHome } from './api.jsx'
import { useAuth } from './AuthContext.jsx'
import FestivalClock from './FestivalClock.jsx'
import LoadState from './LoadState.jsx'
import { formatDay, formatDayRange } from './time.js'
import { useLoad } from './useLoad.js'

// Home: festival title, dates, profile ID and the stored festival clock, with Browse
// Events, Register and Sign In. Published totals and deadlines are added with events.
// Signed-in accounts also see their identity here; this is where a Judge views theirs.
function Home() {
  const { user } = useAuth()
  const { data, error, loading, reload } = useLoad(getHome, 'Could not load the festival details.')
  const festival = data?.festival

  return (
    <section aria-labelledby="page-heading">
      <header className="hero">
        <p className="eyebrow">University Technology Festival</p>
        <h1 id="page-heading">Home</h1>
        <div className="hero__rule" aria-hidden="true" />
        {festival && (
          <>
            <p className="hero__title">{festival.title}</p>
            <p className="lead">
              <time dateTime={festival.days[0]}>{formatDayRange(festival.days)}</time>
              <span aria-hidden="true"> · </span>
              <span>Profile ID <span className="mono">{festival.profileId}</span></span>
            </p>
          </>
        )}
        <div className="actions">
          <Link className="button button--primary" to="/events">Browse Events</Link>
          <Link className="button button--secondary" to="/register">Register</Link>
          <Link className="button button--quiet" to="/sign-in">Sign In</Link>
        </div>
      </header>

      <LoadState loading={loading && !data} error={error} onRetry={reload} />
      {data && !festival && <p className="empty">The festival has not been configured yet.</p>}

      {festival && (
        <div className="grid-2">
          <FestivalClock festival={festival} />
          <section className="card" aria-labelledby="festival-heading">
            <h2 id="festival-heading" className="card__title">Festival</h2>
            <dl className="details">
              <dt>Festival Title</dt><dd>{festival.title}</dd>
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
      )}

      {user && (
        <section className="card card--form section" aria-labelledby="account-heading">
          <h2 id="account-heading" className="card__title">Your account</h2>
          <dl className="details">
            <dt>Name</dt><dd>{user.name}</dd>
            <dt>Email</dt><dd>{user.email}</dd>
            <dt>Role</dt><dd>{user.role}</dd>
          </dl>
        </section>
      )}
    </section>
  )
}

export default Home
