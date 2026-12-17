import { useState } from 'react'
import { getAdminDashboard } from './api.jsx'
import AccountTotals from './AccountTotals.jsx'
import AdvanceClockForm from './AdvanceClockForm.jsx'
import FestivalClock from './FestivalClock.jsx'
import FestivalSettingsForm from './FestivalSettingsForm.jsx'
import FestivalSetupForm from './FestivalSetupForm.jsx'
import LoadState from './LoadState.jsx'
import PageHeader from './PageHeader.jsx'
import { useLoad } from './useLoad.js'

// Admin Dashboard: configure the festival and its clock, and see account totals by role.
// Festival-wide event totals are added with events.
function AdminDashboard() {
  const { data, error, loading, reload, setData } = useLoad(getAdminDashboard, 'Could not load the dashboard.')
  const [setupMessage, setSetupMessage] = useState('')
  const updateFestival = (festival) => setData((current) => ({ ...current, festival }))

  return (
    <section aria-labelledby="page-heading">
      <PageHeader eyebrow="Administrator" title="Admin Dashboard" />
      <LoadState loading={loading && !data} error={error} onRetry={reload} />
      {setupMessage && <p role="status" className="banner banner--success">{setupMessage}</p>}

      {data && !data.festival && (
        <FestivalSetupForm
          onSaved={(festival, message) => {
            updateFestival(festival)
            setSetupMessage(message)
          }}
          onConflict={reload}
        />
      )}

      {data?.festival && (
        <div className="dashboard-grid">
          <div className="stack">
            <FestivalClock festival={data.festival} />
            <AdvanceClockForm festival={data.festival} onAdvanced={updateFestival} />
          </div>
          <div className="stack">
            <FestivalSettingsForm festival={data.festival} onSaved={updateFestival} />
          </div>
        </div>
      )}

      {data && (
        <div className="section">
          <AccountTotals accounts={data.accounts} />
        </div>
      )}
    </section>
  )
}

export default AdminDashboard
