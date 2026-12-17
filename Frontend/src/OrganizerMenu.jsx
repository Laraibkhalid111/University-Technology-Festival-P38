import { NavLink } from 'react-router-dom'

function OrganizerMenu() {
  return (
    <>
      <li><NavLink to="/organizer" end>Organizer Dashboard</NavLink></li>
      <li><NavLink to="/organizer/events" end>Manage Events</NavLink></li>
    </>
  )
}

export default OrganizerMenu
