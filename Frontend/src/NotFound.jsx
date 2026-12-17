import { Link } from 'react-router-dom'

function NotFound() {
  return (
    <section aria-labelledby="page-heading" className="card card--form">
      <h1 id="page-heading">Page not found</h1>
      <p>There is no page at this address.</p>
      <p><Link className="button button--secondary" to="/">Go to Home</Link></p>
    </section>
  )
}

export default NotFound
