import {
  IconArrowUp, IconCalendarWeek, IconCheck, IconClockHour4, IconGavel, IconMapPin, IconSearch, IconTicket, IconTrophy, IconUsersGroup,
} from '@tabler/icons-react'
import Logo from './Logo.jsx'

// Animated product drawings for the landing page. Every name and number in them is example
// data: the blocks that show them are hidden from assistive technology and labelled
// "Example data" on screen. Real festival records only come from the server.
const delay = (step) => ({ '--step': step })

export const Avatar = ({ children, tone = 'violet' }) => <span className="ui-avatar" data-tone={tone}>{children}</span>
const Done = () => <span className="ui-tick"><IconCheck size={12} stroke={3} /></span>

const MENU = [[IconCalendarWeek, 'Program'], [IconUsersGroup, 'Teams'], [IconGavel, 'Judging'], [IconTrophy, 'Results']]

// The app window every showcase scene sits in.
function Window({ active, title, note, children }) {
  return (
    <div className="ui-window">
      <div className="ui-window__side">
        <div className="ui-window__brand"><Logo size={26} /><b>Festival</b></div>
        {MENU.map(([Icon, name]) => (
          <span key={name} className={name === active ? 'is-active' : undefined}><Icon size={16} stroke={1.6} />{name}</span>
        ))}
      </div>
      <div className="ui-window__main">
        <div className="ui-window__bar"><b>{title}</b><span className="ui-chip">{note}</span></div>
        {children}
      </div>
    </div>
  )
}

const HOURS = ['09', '10', '11', '12', '13', '14', '15']
const SESSIONS = [
  [0, 0, 2, 'Sensor Lab', 'azure'], [0, 3, 3, 'Robotics Challenge', 'violet'],
  [1, 1, 2, 'Interface Studio', 'rose'], [1, 4, 2, 'Data Sprint', 'teal'],
  [2, 0, 3, 'Product Pitch', 'amber'], [2, 4, 3, 'Cloud Workshop', 'azure'],
]
export function ProgramScene() {
  return (
    <Window active="Program" title="Festival program" note="By venue">
      <div className="ui-plan">
        <div className="ui-plan__hours">{HOURS.map((hour) => <span key={hour}>{hour}:00</span>)}</div>
        {['Hall A', 'Lab 2', 'Studio'].map((venue, row) => (
          <div className="ui-plan__row" key={venue}>
            <span className="ui-plan__venue">{venue}</span>
            {SESSIONS.filter(([line]) => line === row).map(([line, start, span, name, tone]) => (
              <i key={name} data-tone={tone} style={{ '--start': start, '--span': span, ...delay(line * 2 + start / 2 + 1) }}>{name}<small>{HOURS[start]}:00</small></i>
            ))}
          </div>
        ))}
        <span className="ui-plan__now" />
      </div>
      <div className="ui-pop" style={delay(9)}>
        <b>Robotics Challenge</b>
        <span><IconMapPin size={14} stroke={1.6} />Hall A</span>
        <span><IconClockHour4 size={14} stroke={1.6} />12:00, three hours</span>
        <span><IconTicket size={14} stroke={1.6} />4 of 12 places left</span>
      </div>
    </Window>
  )
}

const MEMBERS = [['HS', 'Hina', 'Captain', 'violet'], ['OR', 'Omar', 'Accepted', 'rose'], ['MA', 'Maha', 'Accepted', 'teal'], ['BK', 'Bilal', 'Accepted', 'amber']]
export function TeamScene() {
  return (
    <Window active="Teams" title="Team Orbit" note="Three to five members">
      <div className="ui-roster">
        {MEMBERS.map(([initials, name, role, tone], row) => (
          <div className="ui-row" key={name} style={delay(row + 1)}>
            <Avatar tone={tone}>{initials}</Avatar><b>{name}</b><span className="ui-row__fill" />
            <span className={role === 'Captain' ? 'ui-chip ui-chip--ink' : 'ui-chip ui-chip--good'}>{role}</span>
          </div>
        ))}
        <div className="ui-row ui-row--open" style={delay(5)}><span className="ui-avatar ui-avatar--open">+</span><span>One seat still open</span></div>
      </div>
      <div className="ui-pop ui-pop--toast" style={delay(8)}><Done /><div><b>Entry confirmed</b><span>Team Orbit in Robotics Challenge</span></div></div>
    </Window>
  )
}

const CRITERIA = [['Design', 45, 88], ['Impact', 35, 92], ['Execution', 20, 85]]
export function JudgingScene() {
  return (
    <Window active="Judging" title="Robotics Challenge" note="Judge 2 of 3">
      <div className="ui-judging">
        <div className="ui-criteria">
          {CRITERIA.map(([name, weight, score], row) => (
            <div key={name} style={{ ...delay(row * 2 + 1), '--score': score / 100 }}>
              <p><b>{name}</b><span>{weight}% of the score</span><strong>{score}</strong></p>
              <span className="ui-slider"><i /><em /></span>
            </div>
          ))}
        </div>
        <div className="ui-gauge" style={delay(7)}>
          <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" /><circle className="ui-gauge__value" cx="60" cy="60" r="52" pathLength="100" style={{ '--value': 88.8 }} /></svg>
          <p><strong>88.8</strong><span>weighted</span></p>
        </div>
      </div>
    </Window>
  )
}

const RANKING = [['Team Orbit', 88.8, 'violet'], ['Team Relay', 86.1, 'rose'], ['Team Lumen', 81.4, 'teal'], ['Team Vector', 78.9, 'amber']]
export function RankingScene() {
  return (
    <Window active="Results" title="Final ranking" note="Published">
      <div className="ui-ranking">
        {RANKING.map(([team, score, tone], row) => (
          <div className="ui-row" key={team} data-first={row === 0 || undefined} style={{ ...delay(4 - row), '--score': (score - 60) / 30 }}>
            <span className="ui-place">{row + 1}</span><Avatar tone={tone}>{team[5]}</Avatar><b>{team}</b>
            <span className="ui-bar"><i /></span><strong>{score.toFixed(1)}</strong>
          </div>
        ))}
      </div>
      <div className="ui-pop ui-pop--toast" style={delay(8)}><span className="ui-tick ui-tick--gold"><IconTrophy size={13} stroke={2} /></span><div><b>Team Orbit wins</b><span>Appeals close after 18 festival hours</span></div></div>
    </Window>
  )
}

// ── Card drawings ─────────────────────────────────────────────────────────
const FOUND = [['T4', 'Robotics Challenge', 'Competition', 'Open'], ['T9', 'Robot Vision Lab', 'Workshop', 'Open'], ['T2', 'Robot Arm Basics', 'Workshop', 'Upcoming']]
export function SearchUi() {
  return (
    <div className="ui-stack ui-stack--search">
      <div className="ui-card ui-search"><IconSearch size={18} stroke={1.6} /><span className="ui-typed">robot</span><span className="ui-chip">3 found</span></div>
      <div className="ui-card ui-found">
        <p className="ui-head"><span>Code</span><span>Event</span><span>State</span></p>
        {FOUND.map(([code, title, format, state], row) => (
          <p key={code} style={delay(row + 4)}><code>{code}</code><span><b>{title}</b><small>{format}</small></span>
            <span className={state === 'Open' ? 'ui-chip ui-chip--good' : 'ui-chip ui-chip--warm'}>{state}</span></p>
        ))}
      </div>
    </div>
  )
}

export function InviteUi() {
  return (
    <div className="ui-stack ui-stack--invite">
      <div className="ui-card ui-letter">
        <p className="ui-label">Team invitation</p>
        <div className="ui-person"><Avatar tone="rose">HS</Avatar><div><b>Hina invited you</b><span>Team Orbit</span></div></div>
        <p>Join the team for Robotics Challenge. The captain enters once three members are in.</p>
        <div className="ui-letter__actions"><span>Decline</span><b>Accept</b></div>
      </div>
      <div className="ui-card ui-joined">
        {MEMBERS.slice(0, 3).map(([initials, name, , tone], row) => (
          <p key={name} style={delay(row * 2 + 3)}><Avatar tone={tone}>{initials}</Avatar><b>{name}</b><Done /></p>
        ))}
      </div>
    </div>
  )
}

export function FeeUi() {
  return (
    <div className="ui-stack ui-stack--fee">
      <div className="ui-card ui-receipt">
        <p className="ui-label">Entry fee</p>
        <p><span>Robotics Challenge</span><b>2,000</b></p>
        <p className="ui-receipt__cut" style={delay(4)}><span>Early entry, 15% off</span><b>−300</b></p>
        <p className="ui-receipt__due" style={delay(6)}><span>To pay</span><strong>1,700</strong></p>
        <div className="ui-window-line"><i /><em /></div>
        <p className="ui-ends"><span>Opens</span><span>Midpoint</span><span>Closes</span></p>
      </div>
    </div>
  )
}

export function QueueUi() {
  return (
    <div className="ui-stack ui-stack--queue">
      <div className="ui-card ui-seats"><p className="ui-label">Interface Studio</p>
        <div>{Array.from({ length: 24 }, (_, seat) => <i key={seat} data-free={seat === 16 || undefined} />)}</div>
        <p><span>One place opened</span></p>
      </div>
      <div className="ui-card ui-queue">
        <p className="ui-queue__next"><span className="ui-place"><IconArrowUp size={14} stroke={2.2} /></span><b>Bilal</b><span className="ui-chip ui-chip--good">Confirmed</span></p>
        <p><span className="ui-place">1</span><b>Maha</b><span className="ui-chip">Waiting</span></p>
        <p><span className="ui-place">2</span><b>Omar</b><span className="ui-chip">Waiting</span></p>
      </div>
    </div>
  )
}

export function AccountUi() {
  return (
    <div className="ui-card ui-form">
      {[['Name', 'Hina Saleem'], ['University', 'Example University'], ['Academic Division', 'A']].map(([label, value], row) => (
        <p key={label} style={delay(row * 2 + 1)}><span>{label}</span><b>{value}</b></p>
      ))}
      <p className="ui-form__send" style={delay(7)}><Done />Account created</p>
    </div>
  )
}

export function TicketUi() {
  return (
    <div className="ui-ticket">
      <div><p className="ui-label">Confirmed entry</p><b>Robotics Challenge</b><p><span><IconMapPin size={14} stroke={1.6} />Hall A</span><span><IconClockHour4 size={14} stroke={1.6} />12:00</span></p></div>
      <div className="ui-ticket__stub"><code>T4</code><IconTicket size={30} stroke={1.3} /></div>
    </div>
  )
}

export function AttendanceUi() {
  return (
    <div className="ui-card ui-joined ui-joined--wide">
      {MEMBERS.map(([initials, name, , tone], row) => (
        <p key={name} style={delay(row * 1.5 + 1)}><Avatar tone={tone}>{initials}</Avatar><b>{name}</b><span className="ui-chip ui-chip--good">Attended</span></p>
      ))}
    </div>
  )
}

export function PodiumUi() {
  return (
    <div className="ui-podium">
      {[['Relay', 2, 'rose', 62], ['Orbit', 1, 'violet', 100], ['Lumen', 3, 'teal', 40]].map(([team, place, tone, height]) => (
        <div key={team} style={{ '--height': `${height}%`, ...delay(4 - place) }}><Avatar tone={tone}>{team[0]}</Avatar><b>{team}</b><i data-tone={tone}>{place}</i></div>
      ))}
    </div>
  )
}
