import { NavLink } from 'react-router-dom'

function ParticipantMenu() {
  return (
    <>
      <li><NavLink to="/participant" end>Participant Dashboard</NavLink></li>
      <li><NavLink to="/participant/profile" end>My Profile</NavLink></li>
    </>
  )
}

export default ParticipantMenu
