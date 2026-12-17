import { getParticipantDashboard } from './api.jsx'
import FestivalSummary from './FestivalSummary.jsx'
import LoadState from './LoadState.jsx'
import PageHeader from './PageHeader.jsx'
import { useLoad } from './useLoad.js'

// Participant Dashboard: the stored festival clock. Open events are added with events.
function ParticipantDashboard() {
  const { data, error, loading, reload } = useLoad(getParticipantDashboard, 'Could not load the dashboard.')
  return (
    <section aria-labelledby="page-heading">
      <PageHeader eyebrow="Participant" title="Participant Dashboard" />
      <LoadState loading={loading && !data} error={error} onRetry={reload} />
      {data && <FestivalSummary festival={data.festival} />}
    </section>
  )
}

export default ParticipantDashboard
