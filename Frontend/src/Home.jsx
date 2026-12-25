import { Link } from 'react-router-dom'
import { IconArrowRight } from '@tabler/icons-react'
import { LinesGradient } from './LinesGradient.jsx'
import { getHome } from './api.jsx'
import { useAuth } from './AuthContext.jsx'
import EmptyState from './EmptyState.jsx'
import EventCard, { EventCardSkeletons } from './EventCard.jsx'
import FestivalClock from './FestivalClock.jsx'
import { HomeFeatures, HomeInvite, HomeMoments, HomeQuestions, HomeSteps } from './HomeSections.jsx'
import { HoverEffect } from './HoverEffect.jsx'
import LoadState from './LoadState.jsx'
import Showcase from './Showcase.jsx'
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
    <section className="home" aria-labelledby="page-heading">
      <header className="hero band">
        <div className="hero__stage">
          <LinesGradient className="hero__lines" />
          <div className="hero__content">
            <h1 id="page-heading">Home</h1>
            <p className="hero__title">{festival ? festival.title : 'University Technology Festival'}</p>
            <p className="hero__title hero__title--quiet">Three days of workshops and competitions. Enter alone, or build a team.</p>
            <div className="actions">
              <Link className="button button--accent" to="/events">Browse Events <IconArrowRight className="button__arrow" size={18} stroke={1.75} aria-hidden="true" /></Link>
              <Link className="button button--light" to="/register">Register</Link>
              {user?.role === 'Judge' && <Link className="button button--light" to="/judge">Assigned Competitions</Link>}
              <Link className="button button--quiet" to="/sign-in">Sign In</Link>
              <Link className="button button--quiet" to="/results">Competition Results</Link>
            </div>
            {festival && (
              <ul className="hero__facts">
                <li><span className="hero__dot" aria-hidden="true" /><strong><time dateTime={festival.days[0]}>{formatDayRange(festival.days)}</time></strong></li>
                <li><span>Profile ID</span><strong className="mono">{festival.profileId}</strong></li>
              </ul>
            )}
            {data && !festival && <p className="hero__empty">The festival has not been configured yet.</p>}
          </div>
          {festival && (
            <div className="hero__row">
              <FestivalClock festival={festival} />
              <dl className="figures" aria-label="Festival at a glance">
                <div className="figure">
                  <dt>Published events</dt>
                  <dd>{data.publishedTotal}</dd>
                </div>
                {festival.days.map((day, index) => (
                  <div className="figure figure--date" key={day}>
                    <dt>Day {index + 1}</dt>
                    <dd><Link to={`/program?day=${day}`}><time dateTime={day}>{formatDay(day)}</time></Link></dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </header>

      <LoadState loading={false} error={error} onRetry={reload} />

      <Showcase />

      <section className="home-block" aria-labelledby="deadlines-heading">
        <div className="section-header">
          <div className="section-title-block">
            <p className="label">Closing soon</p>
            <h2 id="deadlines-heading">Next registration deadlines</h2>
            <p className="section-title-block__more">Published events closing soonest after the current festival time.</p>
          </div>
          <Link className="button button--secondary" to="/events">All events <IconArrowRight className="button__arrow" size={18} stroke={1.75} aria-hidden="true" /></Link>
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
        <section className="card card--form home-account" aria-labelledby="account-heading">
          <h2 id="account-heading" className="card__title">Your account</h2>
          <dl className="details">
            <dt>Name</dt><dd>{user.name}</dd>
            <dt>Email</dt><dd>{user.email}</dd>
            <dt>Role</dt><dd>{user.role}</dd>
          </dl>
        </section>
      )}

      <HomeFeatures />
      <HomeSteps />
      <HomeMoments />
      <HomeQuestions />
      <HomeInvite user={user} />
    </section>
  )
}

export default Home
