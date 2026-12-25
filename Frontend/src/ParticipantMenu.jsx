import { IconBell, IconLayoutDashboard, IconTicket, IconUserCircle, IconUsersGroup } from '@tabler/icons-react'
import NavItem from './NavItem.jsx'

function ParticipantMenu() {
  return (
    <>
      <NavItem to="/participant" end icon={IconLayoutDashboard}>Participant Dashboard</NavItem>
      <NavItem to="/participant/profile" end icon={IconUserCircle}>My Profile</NavItem>
      <NavItem to="/participant/teams" end icon={IconUsersGroup}>Teams</NavItem>
      <NavItem to="/participant/entries" end icon={IconTicket}>Registrations</NavItem>
      <NavItem to="/participant/notices" end icon={IconBell}>Notices</NavItem>
    </>
  )
}

export default ParticipantMenu
