import { Link } from 'react-router-dom'
import { getParticipantDashboard } from './api.jsx'
import EmptyState from './EmptyState.jsx'
import EventCard, { EventCardSkeletons } from './EventCard.jsx'
import FestivalClock from './FestivalClock.jsx'
import LoadState from './LoadState.jsx'
import PageHeader from './PageHeader.jsx'
import { useLoad } from './useLoad.js'
import { CardGlow } from './GlowingEffect.jsx'

// Participant Dashboard: personal details, the stored festival clock and the published
// events that are Open at that clock, with links to Event Details and My Profile.
function ParticipantDashboard() {
  const { data, error, loading, reload } = useLoad(getParticipantDashboard, 'Could not load the dashboard.')
  const user = data?.user

  return (
    <section aria-labelledby="page-heading">
      <PageHeader eyebrow="Participant" title="Participant Dashboard"
        lead={user ? `Welcome, ${user.name}.` : undefined} />
      <LoadState loading={loading && !data} error={error} onRetry={reload} />

      {data && (
        <div className="dashboard-grid">
          <section className="card card--glow" aria-labelledby="details-heading">
            <CardGlow />
            <h2 id="details-heading" className="card__title">Personal details</h2>
            <dl className="details">
              <dt>Name</dt><dd>{user.name}</dd>
              <dt>Email</dt><dd>{user.email}</dd>
              <dt>University</dt><dd>{user.university}</dd>
              <dt>Academic Division</dt><dd>{user.division}</dd>
              <dt>Role</dt><dd>{user.role}</dd>
            </dl>
            <div className="actions">
              <Link className="button button--primary" to="/participant/entries">Registrations</Link>
              <Link className="button button--secondary" to="/participant/profile">My Profile <span className="button__arrow" aria-hidden="true">→</span></Link>
            </div>
          </section>
          {data.festival ? (
            <FestivalClock festival={data.festival} />
          ) : (
            <EmptyState title="Festival not configured">The festival has not been configured yet.</EmptyState>
          )}
        </div>
      )}

      <section className="section" aria-labelledby="open-heading">
        <div className="section-header">
          <div>
            <h2 id="open-heading" className="section-title">Open events</h2>
            <p>Published events open for registration at the current festival time.</p>
          </div>
          <Link className="button button--secondary" to="/events?state=Open">Browse Events <span className="button__arrow" aria-hidden="true">→</span></Link>
        </div>
        {loading && !data && <EventCardSkeletons count={3} />}
        {data && data.openEvents.length === 0 && (
          <EmptyState title="Nothing open right now">
            No published event is open for registration at the current festival time.
          </EmptyState>
        )}
        {data && data.openEvents.length > 0 && (
          <ul className="event-grid">
            {data.openEvents.map((event) => <li key={event.code}><EventCard event={event} /></li>)}
          </ul>
        )}
      </section>
    </section>
  )
}

export default ParticipantDashboard
