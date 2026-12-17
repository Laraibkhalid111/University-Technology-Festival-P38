import { getOrganizerDashboard } from './api.jsx'
import FestivalSummary from './FestivalSummary.jsx'
import LoadState from './LoadState.jsx'
import PageHeader from './PageHeader.jsx'
import { useLoad } from './useLoad.js'

// Organizer Dashboard: the stored festival clock. Owned event counts are added with events.
function OrganizerDashboard() {
  const { data, error, loading, reload } = useLoad(getOrganizerDashboard, 'Could not load the dashboard.')
  return (
    <section aria-labelledby="page-heading">
      <PageHeader eyebrow="Organizer" title="Organizer Dashboard" />
      <LoadState loading={loading && !data} error={error} onRetry={reload} />
      {data && <FestivalSummary festival={data.festival} />}
    </section>
  )
}

export default OrganizerDashboard
