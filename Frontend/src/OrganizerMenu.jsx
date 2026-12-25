import { IconCalendarCog, IconLayoutDashboard } from '@tabler/icons-react'
import NavItem from './NavItem.jsx'

function OrganizerMenu() {
  return (
    <>
      <NavItem to="/organizer" end icon={IconLayoutDashboard}>Organizer Dashboard</NavItem>
      <NavItem to="/organizer/events" end icon={IconCalendarCog}>Manage Events</NavItem>
    </>
  )
}

export default OrganizerMenu
