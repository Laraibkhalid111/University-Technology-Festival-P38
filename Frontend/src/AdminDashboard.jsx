import { useState } from 'react'
import { IconBuilding, IconReceipt, IconScale, IconUsers } from '@tabler/icons-react'
import { getAdminDashboard } from './api.jsx'
import AccountTotals from './AccountTotals.jsx'
import AdminEvents from './AdminEvents.jsx'
import AdvanceClockForm from './AdvanceClockForm.jsx'
import EventTotals from './EventTotals.jsx'
import FestivalClock from './FestivalClock.jsx'
import FestivalSettingsForm from './FestivalSettingsForm.jsx'
import FestivalSetupForm from './FestivalSetupForm.jsx'
import LoadState from './LoadState.jsx'
import PageHeader from './PageHeader.jsx'
import QuickLinks from './QuickLinks.jsx'
import { useLoad } from './useLoad.js'

const LINKS = [
  { to: '/admin/users', title: 'Users', text: 'Find accounts and add staff', icon: IconUsers },
  { to: '/admin/venues', title: 'Venues', text: 'Rooms, seats and allocations', icon: IconBuilding },
  { to: '/admin/finance', title: 'Finance and Cancellation', text: 'Payments, refunds and reports', icon: IconReceipt },
  { to: '/admin/appeals', title: 'Appeal Review', text: 'Rule on captains’ appeals', icon: IconScale },
]

// Admin Dashboard: configure the festival and its clock, see account totals by role and
// festival-wide event totals by state, and inspect every event (read-only).
function AdminDashboard() {
  const { data, error, loading, reload, setData } = useLoad(getAdminDashboard, 'Could not load the dashboard.')
  const [setupMessage, setSetupMessage] = useState('')
  // A clock advance changes event states, so the totals and inspection list are reloaded.
  const updateFestival = (festival) => setData((current) => ({ ...current, festival }))
  const advanced = (festival) => {
    updateFestival(festival)
    reload()
  }

  return (
    <section aria-labelledby="page-heading">
      <PageHeader eyebrow="Administrator" title="Admin Dashboard" />
      <QuickLinks label="Administration" items={LINKS} />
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
            <AdvanceClockForm festival={data.festival} onAdvanced={advanced} />
          </div>
          <div className="stack">
            <FestivalSettingsForm festival={data.festival} onSaved={updateFestival} />
          </div>
        </div>
      )}

      {data && (
        <div className="section dashboard-grid">
          <EventTotals id="event-totals-heading" title="Events by state" counts={data.events} />
          <AccountTotals accounts={data.accounts} />
        </div>
      )}

      {data?.festival && <AdminEvents refreshKey={data.festival.clockMinute} />}
    </section>
  )
}

export default AdminDashboard
