import { NavLink } from 'react-router-dom'

// One menu destination. The icon shows in the folded menu, where there is room for it.
function NavItem({ to, end, icon: Icon, className, after: After, children }) {
  return (
    <li>
      <NavLink to={to} end={end} className={className}>
        <Icon size={20} stroke={1.6} aria-hidden="true" />{children}
        {After && <After className="nav-cta__arrow" size={15} stroke={2} aria-hidden="true" />}
      </NavLink>
    </li>
  )
}

export default NavItem
