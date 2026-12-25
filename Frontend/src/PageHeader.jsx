import {
  IconBell, IconBuilding, IconCalendarCog, IconCalendarEvent, IconCalendarWeek, IconGavel, IconLayoutDashboard,
  IconListCheck, IconReceipt, IconScale, IconSpeakerphone, IconTicket, IconTrophy, IconUserCircle, IconUsers, IconUsersGroup,
} from '@tabler/icons-react'
import { LinesGradient } from './LinesGradient.jsx'

// The icon for each screen, shown beside its eyebrow on the dark band. Sign In and Register sit inside a card and have none.
const ICONS = {
  Events: IconCalendarEvent,
  'Event Details': IconTicket,
  'Festival Program': IconCalendarWeek,
  'Competition Results': IconTrophy,
  'My Competition Result': IconTrophy,
  'Result Publication': IconSpeakerphone,
  'Participant Dashboard': IconLayoutDashboard,
  'Organizer Dashboard': IconLayoutDashboard,
  'Admin Dashboard': IconLayoutDashboard,
  'My Profile': IconUserCircle,
  Teams: IconUsersGroup,
  Registrations: IconTicket,
  'Event entries': IconListCheck,
  'Notification centre': IconBell,
  'Financial Statement': IconReceipt,
  'Finance and Cancellation': IconReceipt,
  'Manage Events': IconCalendarCog,
  Users: IconUsers,
  'Venues and Allocations': IconBuilding,
  'Appeal Review': IconScale,
  'Assigned Competitions': IconGavel,
}

// Page heading band: optional content above (breadcrumb), optional eyebrow, the exact
// P38 screen name as h1, optional lead and extra content, and the festival ribbon on the right.
function PageHeader({ eyebrow, title, lead, top, icon: Icon = ICONS[title], art, children }) {
  return (
    <header className="page-header">
      <div className="page-header__main">
      {top}
      {eyebrow && <p className="eyebrow">{Icon && <Icon size={20} stroke={1.75} aria-hidden="true" />}{eyebrow}</p>}
      <h1 id="page-heading">{title}</h1>
      {children}
      </div>
      {lead && <p className="lead">{lead}</p>}
      {art}
      {Icon && !art && <LinesGradient className="page-header__lines" lines={24} spacing={9} amplitude={26} />}
    </header>
  )
}

export default PageHeader
