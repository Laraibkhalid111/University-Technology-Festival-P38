import { Link } from 'react-router-dom'
import { IconArrowRight, IconPlus } from '@tabler/icons-react'
import { HOME_BY_ROLE } from './AuthContext.jsx'
import { LineField } from './LineField.jsx'
import Moments from './Moments.jsx'
import ProcessBoard from './ProcessBoard.jsx'
import { FeeUi, InviteUi, QueueUi, SearchUi } from './Scenes.jsx'
import confetti from './media/confetti.avif'

// A section heading in two tones: the point first, then the detail in a quieter colour.
export function SectionTitle({ id, label, title, children }) {
  return (
    <div className="section-title-block reveal">
      <p className="label">{label}</p>
      <h2 id={id}>{title} <span>{children}</span></h2>
    </div>
  )
}

const FEATURES = [
  { title: 'Find the right event.', text: 'Search by title and filter by format or registration state.', tone: 'violet', to: '/events', Art: SearchUi, label: 'Open Events' },
  { title: 'Enter as a team.', text: 'Invite members by email and enter once three have joined.', tone: 'rose', Art: InviteUi },
  { title: 'Pay less when you are early.', text: 'Confirm before the midpoint of the registration window for 15% off.', tone: 'amber', Art: FeeUi },
  { title: 'A waiting list that moves.', text: 'When a place opens, it goes to the entries already waiting.', tone: 'azure', Art: QueueUi },
]

export function HomeFeatures() {
  return (
    <section className="night" aria-labelledby="features-heading" data-dark>
      <SectionTitle id="features-heading" label="Taking part" title="Everything from entry to result.">
        One account for your events, your team and your payments.
      </SectionTitle>
      <div className="features">
        {FEATURES.map(({ title, text, tone, to, Art, label }) => (
          <article className="feature reveal" data-tone={tone} key={title}>
            <h3>{title} <span>{text}</span></h3>
            {to && <Link className="feature__link" to={to} aria-label={label}><IconArrowRight size={18} stroke={1.75} aria-hidden="true" /></Link>}
            <div className="feature__art" aria-hidden="true"><LineField seed={tone + 4} lines={44} /><Art /></div>
          </article>
        ))}
      </div>
      <p className="example-note">Names and amounts in these pictures are examples.</p>
    </section>
  )
}

export function HomeSteps() {
  return (
    <section className="home-block" aria-labelledby="steps-heading">
      <SectionTitle id="steps-heading" label="How it works" title="Five steps to the final ranking.">
        From a new account to a published result.
      </SectionTitle>
      <ProcessBoard />
    </section>
  )
}

export function HomeMoments() {
  return (
    <section className="home-block" aria-labelledby="moments-heading">
      <SectionTitle id="moments-heading" label="On the day" title="Learn, build, present.">
        Workshops for one person, competitions for a team.
      </SectionTitle>
      <Moments />
      <p className="example-note">Stock photographs from Unsplash, not from this festival.</p>
    </section>
  )
}

const QUESTIONS = [
  ['Who can create an account?', 'Anyone can create a participant account. Organizer and judge accounts are created by the festival administrator.'],
  ['How many events can I enter?', 'You can hold up to four confirmed entries. Entries on a waiting list do not count towards that limit.'],
  ['What if my sessions overlap?', 'An entry is not confirmed when it overlaps a session you already hold. For a team, this applies to every member.'],
  ['Do I pay through this website?', 'Payments here are simulated. You submit a reference for the balance and an administrator verifies it. No real payment is taken.'],
  ['What happens if I withdraw?', 'You can withdraw while registration is open. 80% of your verified payment becomes refundable, or all of it if the event is canceled.'],
]

export function HomeQuestions() {
  return (
    <section className="home-block home-questions" aria-labelledby="questions-heading">
      <SectionTitle id="questions-heading" label="Questions" title="Before you enter.">
        Short answers to the rules people ask about first.
      </SectionTitle>
      <div className="questions">
        {QUESTIONS.map(([question, answer]) => (
          <details className="question" key={question} name="home-questions">
            <summary>{question}<IconPlus size={20} stroke={1.5} aria-hidden="true" /></summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

export function HomeInvite({ user }) {
  const dashboard = user && (user.role === 'Judge' ? '/judge' : HOME_BY_ROLE[user.role])
  return (
    <section className="invite" aria-labelledby="invite-heading" data-dark>
      <img className="invite__photo" src={confetti} alt="" loading="lazy" width="2000" height="1000" />
      <div className="invite__content reveal">
        <h2 id="invite-heading">{user ? 'Pick up where you left off.' : 'Find your place at the festival.'}</h2>
        <p>{user ? 'Your dashboard has everything for your role.' : 'Create a participant account, then enter your first event.'}</p>
        <Link className="button button--white" to={user ? dashboard : '/register'}>
          {user ? 'Go to your dashboard' : 'Create your account'}<IconArrowRight className="button__arrow" size={18} stroke={1.75} aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}
