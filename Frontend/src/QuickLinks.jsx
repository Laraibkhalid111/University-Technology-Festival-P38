import { Link } from 'react-router-dom'
import { IconArrowUpRight } from '@tabler/icons-react'

const TONES = ['violet', 'rose', 'azure', 'amber']

// Icon tiles for the places a dashboard leads to. The title is the link and the whole
// tile is clickable.
function QuickLinks({ label, items }) {
  return (
    <nav className="quick-links" aria-label={label}>
      <ul>
        {items.map(({ to, title, text, icon: Icon }, index) => (
          <li className="quick-link" data-tone={TONES[index % TONES.length]} key={to}>
            <span className="icon-tile" aria-hidden="true"><Icon size={22} stroke={1.6} /></span>
            <div>
              <Link to={to}>{title}</Link>
              <p>{text}</p>
            </div>
            <IconArrowUpRight className="quick-link__arrow" size={18} stroke={1.75} aria-hidden="true" />
          </li>
        ))}
      </ul>
    </nav>
  )
}

export default QuickLinks
