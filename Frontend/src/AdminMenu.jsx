import { IconBuilding, IconLayoutDashboard, IconUsers } from '@tabler/icons-react'
import NavItem from './NavItem.jsx'

function AdminMenu() {
  return (
    <>
      <NavItem to="/admin" end icon={IconLayoutDashboard}>Admin Dashboard</NavItem>
      <NavItem to="/admin/users" end icon={IconUsers}>Users</NavItem>
      <NavItem to="/admin/venues" icon={IconBuilding}>Venues</NavItem>
    </>
  )
}

export default AdminMenu
