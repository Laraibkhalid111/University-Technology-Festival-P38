import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { IconArrowRight, IconCalendarEvent, IconCalendarWeek, IconHome, IconLogin2, IconLogout, IconUserPlus } from '@tabler/icons-react'
import { useAuth } from './AuthContext.jsx'
import ParticipantMenu from './ParticipantMenu.jsx'
import OrganizerMenu from './OrganizerMenu.jsx'
import AdminMenu from './AdminMenu.jsx'
import Logo from './Logo.jsx'
import NavItem from './NavItem.jsx'

const ROLE_MENUS = {
  Participant: ParticipantMenu,
  Organizer: OrganizerMenu,
  Administrator: AdminMenu,
}

// Every menu starts with Home and Events. Signed-in accounts get their role's
// destinations and Sign Out; visitors get Sign In and Register.
// On narrow screens the menu folds behind a "Menu" button.
function Navbar() {
  const { status, user, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [signingOut, setSigningOut] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const toggleRef = useRef(null)
  const headerRef = useRef(null)
  const RoleMenu = user ? ROLE_MENUS[user.role] : null

  // Close the mobile menu after moving to another page, and whenever a menu link is
  // followed (including a link to the page already open).
  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  // The header turns navy while a dark section is behind it, so it always belongs to the page.
  useEffect(() => {
    let frame = 0
    function check() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const dark = [...document.querySelectorAll('[data-dark]')].some((section) => {
          const { top, bottom } = section.getBoundingClientRect()
          return top <= 40 && bottom > 40
        })
        headerRef.current?.toggleAttribute('data-night', dark)
        headerRef.current?.toggleAttribute('data-scrolled', window.scrollY > 8)
      })
    }
    check()
    window.addEventListener('scroll', check, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', check)
    }
  }, [location.pathname])

  // Escape closes the open menu and returns focus to the Menu button.
  useEffect(() => {
    if (!menuOpen) return undefined
    function handleKey(event) {
      if (event.key !== 'Escape') return
      setMenuOpen(false)
      toggleRef.current?.focus()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [menuOpen])

  // Leave the current page before the session ends. Otherwise the restricted page would
  // send the signed-out visitor to Sign In with a return path, and the next account to
  // sign in would be taken to the previous account's page.
  async function handleSignOut() {
    setSigningOut(true)
    navigate('/sign-in', { replace: true })
    try {
      await signOut()
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <header ref={headerRef} className="site-header">
      <div className="site-header__inner">
        <Link className="wordmark" to="/">
          <Logo />
          <span>University Technology <em>Festival</em></span>
          <span className="wordmark__tag">P38</span>
        </Link>
        <button
          ref={toggleRef}
          type="button"
          className="menu-toggle"
          aria-expanded={menuOpen ? 'true' : 'false'}
          aria-controls="main-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className="menu-toggle__bars" aria-hidden="true" />
          Menu
        </button>
        <nav id="main-navigation" className="site-nav" aria-label="Main" data-open={menuOpen ? 'true' : 'false'}
          onClick={(event) => { if (event.target.closest('a')) setMenuOpen(false) }}>
          <ul>
            <NavItem to="/" end icon={IconHome}>Home</NavItem>
            <NavItem to="/events" end icon={IconCalendarEvent}>Events</NavItem>
            <NavItem to="/program" icon={IconCalendarWeek}>Program</NavItem>
            {RoleMenu && <RoleMenu />}
            {user && (
              <li>
                <button type="button" className="nav-signout" onClick={handleSignOut} disabled={signingOut}>
                  <IconLogout size={20} stroke={1.6} aria-hidden="true" />Sign Out
                </button>
              </li>
            )}
            {!user && status !== 'loading' && (
              <>
                <NavItem to="/sign-in" icon={IconLogin2}>Sign In</NavItem>
                <NavItem to="/register" icon={IconUserPlus} className="nav-cta" after={IconArrowRight}>Register</NavItem>
              </>
            )}
          </ul>
        </nav>
      </div>
    </header>
  )
}

export default Navbar
