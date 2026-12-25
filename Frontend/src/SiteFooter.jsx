import { Link } from 'react-router-dom'
import { IconArrowUp, IconClock } from '@tabler/icons-react'
import { HOME_BY_ROLE, useAuth } from './AuthContext.jsx'
import Logo from './Logo.jsx'
import audience from './media/audience.avif'

function toTop() {
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' })
}

// The footer on every view: the festival name, link columns, and a photograph that rises
// out of the navy at the very end of the page.
function SiteFooter() {
  const { user } = useAuth()
  const dashboard = user && (user.role === 'Judge' ? '/judge' : HOME_BY_ROLE[user.role])
  return (
    <footer className="site-footer" data-dark>
      <div className="site-footer__inner">
        <div className="site-footer__intro">
          <p className="site-footer__brand"><Logo size={40} />University Technology Festival</p>
          <p className="site-footer__lead">Learn something new. <span>Build it with a team. Show it to three judges.</span></p>
        </div>
        <nav aria-label="Festival links">
          <h2>Festival</h2>
          <ul>
            <li><Link to="/">Home</Link></li>
            <li><Link to="/events">Events</Link></li>
            <li><Link to="/program">Program</Link></li>
            <li><Link to="/results">Results</Link></li>
          </ul>
        </nav>
        <nav aria-label="Account links">
          <h2>Account</h2>
          <ul>
            {user ? <li><Link to={dashboard}>Your dashboard</Link></li> : (
              <>
                <li><Link to="/sign-in">Sign In</Link></li>
                <li><Link to="/register">Register</Link></li>
              </>
            )}
          </ul>
        </nav>
      </div>
      <div className="site-footer__legal">
        <p>Profile ID <span className="mono">P38</span></p>
        <p><IconClock size={16} stroke={1.6} aria-hidden="true" />All times are Pakistan time (PKT).</p>
        <button type="button" onClick={toTop}>Back to top<span><IconArrowUp size={16} stroke={2} aria-hidden="true" /></span></button>
      </div>
      <img className="site-footer__photo" src={audience} alt="" loading="lazy" width="2000" height="900" />
    </footer>
  )
}

export default SiteFooter
