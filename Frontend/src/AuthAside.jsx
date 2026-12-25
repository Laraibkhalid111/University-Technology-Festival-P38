import { IconCalendarEvent, IconClockHour4, IconUserPlus } from '@tabler/icons-react'
import { LinesGradient } from './LinesGradient.jsx'
import Logo from './Logo.jsx'
import stage from './media/stage.avif'

// The navy panel beside Sign In and Register. Decorative context only: the form beside
// it carries every label and action.
function AuthAside() {
  return (
    <aside className="auth__aside" aria-label="About the festival">
      <img className="auth__photo" src={stage} alt="" width="1400" height="900" />
      <LinesGradient className="auth__lines" lines={18} spacing={8} />
      <div>
        <Logo size={44} />
        <p className="auth__brand">University Technology Festival. <em>Your place in three days of making things.</em></p>
      </div>
      <ul className="auth__points">
        <li><IconCalendarEvent size={20} stroke={1.6} aria-hidden="true" />Three days of workshops and competitions.</li>
        <li><IconClockHour4 size={20} stroke={1.6} aria-hidden="true" />Browse published events and their registration deadlines.</li>
        <li><IconUserPlus size={20} stroke={1.6} aria-hidden="true" />Public registration creates participant accounts.</li>
      </ul>
    </aside>
  )
}

export default AuthAside
