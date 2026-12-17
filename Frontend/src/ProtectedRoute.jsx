import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext.jsx'

// Shows a restricted view only to the allowed roles. This is for navigation only:
// the server checks every request again and is the real authority.
function ProtectedRoute({ roles, children }) {
  const { status, user, message, refresh, signedOut } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <p role="status" className="loading">Loading…</p>
  }

  if (status === 'error') {
    return (
      <div role="alert" className="banner banner--error">
        <p>{message}</p>
        <button type="button" className="button button--secondary" onClick={refresh}>Try again</button>
      </div>
    )
  }

  if (!user) {
    // After a deliberate Sign Out there is no page to return to.
    if (signedOut) return <Navigate to="/sign-in" replace />
    return <Navigate to="/sign-in" replace state={{ from: location.pathname + location.search }} />
  }

  if (!roles.includes(user.role)) {
    return (
      <section aria-labelledby="page-heading" className="card card--form">
        <p className="eyebrow">Restricted</p>
        <h1 id="page-heading">Access denied</h1>
        <p role="alert" className="banner banner--error">
          This page is only available to {roles.join(', ')} accounts. You are signed in as a {user.role}.
        </p>
      </section>
    )
  }

  return children
}

export default ProtectedRoute
