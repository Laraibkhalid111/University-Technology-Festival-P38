import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { AuthProvider } from './AuthContext.jsx'
import Navbar from './Navbar.jsx'
import SiteFooter from './SiteFooter.jsx'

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
      <SiteFooter />
    </AuthProvider>
  )
}

export default App
