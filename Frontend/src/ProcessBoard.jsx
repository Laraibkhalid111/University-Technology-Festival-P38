import { IconAward, IconCalendarWeek, IconCheck, IconListSearch, IconTicket, IconUserPlus } from '@tabler/icons-react'
import { AccountUi, AttendanceUi, PodiumUi, SearchUi, TicketUi } from './Scenes.jsx'
import { useAutoplay } from './useAutoplay.js'

const STEPS = [
  { title: 'Create your account', when: 'Any time', icon: IconUserPlus, Art: AccountUi, points: ['Open to everyone', 'One account for all events'],
    text: 'Register with your name, email, university and academic division. You start as a participant.' },
  { title: 'Choose your events', when: 'Any time', icon: IconListSearch, Art: SearchUi, points: ['Workshops', 'Competitions', 'Live registration state'],
    text: 'Search by title, filter by format and state, and sort by fee or closing time.' },
  { title: 'Request your place', when: 'While registration is open', icon: IconTicket, Art: TicketUi, points: ['Up to four confirmations', 'No overlapping sessions'],
    text: 'Enter a workshop yourself, or let your captain enter the team. If the event is full, you join the waiting list.' },
  { title: 'Take part', when: 'On festival days', icon: IconCalendarWeek, Art: AttendanceUi, points: ['Day, time and venue in the program', 'Attendance per session'],
    text: 'Come to your session. The organizer records who attended, and qualified teams go on to judging.' },
  { title: 'Follow the ranking', when: 'After judging', icon: IconAward, Art: PodiumUi, points: ['Three judges', '18 festival hours to appeal'],
    text: 'Results appear once every qualified team has been judged. A captain can appeal after publication.' },
]

// Five steps on a board: the list on the left moves on by itself, the panel on the right
// shows the chosen step.
function ProcessBoard() {
  const play = useAutoplay(STEPS.length)
  const { title, when, text, points, Art } = STEPS[play.index]
  return (
    <div ref={play.ref} className="board reveal" data-running={play.running}>
      <ol className="board__steps">
        {STEPS.map((step, index) => (
          <li key={step.title} data-done={index < play.index || undefined}>
            <button type="button" aria-pressed={index === play.index} onClick={() => play.select(index)}>
              <span className="board__marker">{index < play.index ? <IconCheck size={16} stroke={2.4} aria-hidden="true" /> : <step.icon size={17} stroke={1.7} aria-hidden="true" />}</span>
              <span className="board__name">{step.title}<small>{step.when}</small></span>
              {index === play.index && <span className="board__progress"><i onAnimationEnd={play.next} /></span>}
            </button>
          </li>
        ))}
      </ol>
      <div className="board__panel">
        <div className="board__art" aria-hidden="true" key={play.index}><Art /></div>
        <div className="board__text">
          <p className="label">Step {play.index + 1} · {when}</p>
          <h3>{title}</h3>
          <p>{text}</p>
          <ul className="points">{points.map((point) => <li key={point}><IconCheck size={14} stroke={2.6} aria-hidden="true" />{point}</li>)}</ul>
        </div>
      </div>
    </div>
  )
}

export default ProcessBoard
