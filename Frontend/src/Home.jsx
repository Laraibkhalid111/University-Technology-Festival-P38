import { Link } from 'react-router-dom'
import { LinesGradient } from './LinesGradient.jsx'
import { getHome } from './api.jsx'
import { useAuth } from './AuthContext.jsx'
import EmptyState from './EmptyState.jsx'
import EventCard, { EventCardSkeletons } from './EventCard.jsx'
import FestivalClock from './FestivalClock.jsx'
import { HoverEffect } from './HoverEffect.jsx'
import LoadState from './LoadState.jsx'
import { formatDay, formatDayRange } from './time.js'
import { useLoad } from './useLoad.js'

// Home: festival title, the three dates, profile ID P38, the stored festival clock, the
// total of published events and the next three registration deadlines with links, plus
// Browse Events, Register and Sign In. Signed-in accounts also see their identity here;
// this is where a Judge views theirs.
function Home() {
  const { user } = useAuth()
  const { data, error, loading, reload } = useLoad(getHome, 'Could not load the festival details.')
  const festival = data?.festival

  return (
    <section aria-labelledby="page-heading">
      <header className="hero band">
        <div className="hero__stage">
          <LinesGradient className="hero__lines" />
        <div className="hero__grid">
          <div className="hero__content">
            <h1 id="page-heading">Home</h1>
            {festival ? (
              <p className="hero__title">{festival.title}</p>
            ) : (
              <p className="hero__title">University Technology <em>Festival</em></p>
            )}
            {festival && (
              <ul className="hero__facts">
                <li><span>Dates</span><strong><time dateTime={festival.days[0]}>{formatDayRange(festival.days)}</time></strong></li>
                <li><span>Profile ID</span><strong className="mono">{festival.profileId}</strong></li>
              </ul>
            )}
            {data && !festival && <p className="hero__empty">The festival has not been configured yet.</p>}
            <div className="actions">
              <Link className="button button--accent" to="/events">Browse Events <span className="button__arrow" aria-hidden="true">→</span></Link>
              <Link className="button button--light" to="/results">Competition Results</Link>
              {user?.role === 'Judge' && <Link className="button button--light" to="/judge">Assigned Competitions</Link>}
              <Link className="button button--light" to="/register">Register</Link>
              <Link className="button button--quiet" to="/sign-in">Sign In</Link>
            </div>
          </div>
          {festival && <FestivalClock festival={festival} />}
        </div>
        </div>
      </header>

      <LoadState loading={false} error={error} onRetry={reload} />

      {festival && (
        <dl className="figures" aria-label="Festival at a glance">
          <div className="figure">
            <dt>Published events</dt>
            <dd>{data.publishedTotal}<small>Workshops and competitions</small></dd>
          </div>
          {festival.days.map((day, index) => (
            <div className="figure figure--date" key={day}>
              <dt>Day {index + 1}</dt>
              <dd><time dateTime={day}>{formatDay(day)}</time></dd>
            </div>
          ))}
        </dl>
      )}

      <section aria-labelledby="deadlines-heading">
        <div className="section-header">
          <div>
            <h2 id="deadlines-heading" className="section-title">Next registration deadlines</h2>
            <p>Published events closing soonest after the current festival time.</p>
          </div>
          <Link className="button button--secondary" to="/events">All events <span className="button__arrow" aria-hidden="true">→</span></Link>
        </div>
        {loading && !data && <EventCardSkeletons count={3} />}
        {data && data.deadlines.length === 0 && (
          <EmptyState title="No upcoming deadlines">
            No published event closes after the current festival time.
          </EmptyState>
        )}
        {data && data.deadlines.length > 0 && (
          <HoverEffect as="ol" className="event-grid deadline-list" items={data.deadlines}
            getKey={(event) => event.code} renderItem={(event) => <EventCard event={event} />} />
        )}
      </section>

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
