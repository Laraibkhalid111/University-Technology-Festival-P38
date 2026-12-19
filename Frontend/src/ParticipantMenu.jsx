import { NavLink } from 'react-router-dom'

function ParticipantMenu() {
  return (
    <>
      <li><NavLink to="/participant" end>Participant Dashboard</NavLink></li>
      <li><NavLink to="/participant/profile" end>My Profile</NavLink></li>
      <li><NavLink to="/participant/teams" end>Teams</NavLink></li>
      <li><NavLink to="/participant/entries" end>Registrations</NavLink></li>
      <li><NavLink to="/participant/notices" end>Notices</NavLink></li>
    </>
  )
}

export default ParticipantMenu
