import { NavLink } from 'react-router-dom'

function AdminMenu() {
  return (
    <>
      <li><NavLink to="/admin" end>Admin Dashboard</NavLink></li>
      <li><NavLink to="/admin/users" end>Users</NavLink></li>
      <li><NavLink to="/admin/venues">Venues</NavLink></li>
    </>
  )
}

export default AdminMenu
