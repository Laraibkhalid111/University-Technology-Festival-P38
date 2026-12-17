import { Outlet } from 'react-router-dom'
import { AuthProvider } from './AuthContext.jsx'
import Navbar from './Navbar.jsx'

// Shared layout: skip link, header with the menu, then the current view.
function App() {
  return (
    <AuthProvider>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <Navbar />
      <main id="main-content" className="site-main" tabIndex={-1}>
        <Outlet />
      </main>
    </AuthProvider>
  )
}

export default App
