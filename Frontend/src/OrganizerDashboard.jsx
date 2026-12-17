import { Link } from 'react-router-dom'
import { getOrganizerDashboard } from './api.jsx'
import EventTotals from './EventTotals.jsx'
import FestivalSummary from './FestivalSummary.jsx'
import LoadState from './LoadState.jsx'
import PageHeader from './PageHeader.jsx'
import { useLoad } from './useLoad.js'

// Organizer Dashboard: the stored festival clock and owned event counts by state.
function OrganizerDashboard() {
  const { data, error, loading, reload } = useLoad(getOrganizerDashboard, 'Could not load the dashboard.')
  return (
    <section aria-labelledby="page-heading">
      <PageHeader eyebrow="Organizer" title="Organizer Dashboard" />
      <LoadState loading={loading && !data} error={error} onRetry={reload} />
      {data && (
        <div className="stack">
          <FestivalSummary festival={data.festival} />
          <EventTotals id="owned-events-heading" title="Your events by state" counts={data.events}>
            <div className="actions">
              <Link className="button button--primary" to="/organizer/events">Manage Events</Link>
            </div>
          </EventTotals>
        </div>
      )}
    </section>
  )
}

export default OrganizerDashboard
