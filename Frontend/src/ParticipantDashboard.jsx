import { Link } from 'react-router-dom'
import { IconArrowRight, IconBell, IconTicket, IconUserCircle, IconUsersGroup } from '@tabler/icons-react'
import { getParticipantDashboard } from './api.jsx'
import EmptyState from './EmptyState.jsx'
import EventCard, { EventCardSkeletons } from './EventCard.jsx'
import FestivalClock from './FestivalClock.jsx'
import LoadState from './LoadState.jsx'
import PageHeader from './PageHeader.jsx'
import QuickLinks from './QuickLinks.jsx'
import { useLoad } from './useLoad.js'
import { CardGlow } from './GlowingEffect.jsx'

const LINKS = [
  { to: '/participant/entries', title: 'Registrations', text: 'Request places and see your entries', icon: IconTicket },
  { to: '/participant/teams', title: 'Teams', text: 'Rosters and invitations', icon: IconUsersGroup },
  { to: '/participant/notices', title: 'Notices', text: 'Changes to your entries', icon: IconBell },
  { to: '/participant/profile', title: 'My Profile', text: 'Your name and university', icon: IconUserCircle },
]

// Participant Dashboard: personal details, the stored festival clock and the published
// events that are Open at that clock, with links to Event Details and My Profile.
function ParticipantDashboard() {
  const { data, error, loading, reload } = useLoad(getParticipantDashboard, 'Could not load the dashboard.')
  const user = data?.user

  return (
    <section aria-labelledby="page-heading">
      <PageHeader eyebrow="Participant" title="Participant Dashboard"
        lead={user ? `Welcome, ${user.name}.` : undefined} />
      <QuickLinks label="Your festival" items={LINKS} />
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
          <Link className="button button--secondary" to="/events?state=Open">Browse Events <IconArrowRight className="button__arrow" size={18} stroke={1.75} aria-hidden="true" /></Link>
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
