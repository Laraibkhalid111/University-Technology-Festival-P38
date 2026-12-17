import { Suspense } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { AuthProvider } from './AuthContext.jsx'
import Navbar from './Navbar.jsx'

// Shared layout: skip link, header with the menu, the current view and a footer.
// Views load on demand, so the loading line shows while a view's code arrives.
function App() {
  return (
    <AuthProvider>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <Navbar />
      <main id="main-content" className="site-main" tabIndex={-1}>
        <Suspense fallback={<p role="status" className="loading">Loading…</p>}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="site-footer">
        <div className="site-footer__inner">
          <p>University Technology Festival · Profile ID <span className="mono">P38</span></p>
          <p>All times are Pakistan time (PKT). <Link to="/events">Events</Link></p>
        </div>
      </footer>
    </AuthProvider>
  )
}

export default App
