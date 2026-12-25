import { Link } from 'react-router-dom'
import { IconArrowLeft, IconMapQuestion } from '@tabler/icons-react'

function NotFound() {
  return (
    <section aria-labelledby="page-heading" className="card card--form not-found">
      <span className="icon-tile icon-tile--large" aria-hidden="true"><IconMapQuestion size={34} stroke={1.4} /></span>
      <h1 id="page-heading">Page not found</h1>
      <p>There is no page at this address.</p>
      <p><Link className="button button--secondary" to="/"><IconArrowLeft size={18} aria-hidden="true" />Go to Home</Link></p>
    </section>
  )
}

export default NotFound
