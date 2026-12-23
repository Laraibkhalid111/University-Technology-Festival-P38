import { CardGlow } from './GlowingEffect.jsx'

const ROLES = ['Participant', 'Organizer', 'Judge', 'Administrator']

// Account totals by role, counted by the server from stored accounts.
function AccountTotals({ accounts }) {
  return (
    <section className="card card--glow" aria-labelledby="accounts-heading">
      <CardGlow />
      <h2 id="accounts-heading" className="card__title">Accounts by role</h2>
      <dl className="stats">
        {ROLES.map((role) => (
          <div className="stat" key={role}>
            <dt className="stat__label">{role}</dt>
            <dd className="stat__value">{accounts[role]}</dd>
          </div>
        ))}
        <div className="stat stat--total">
          <dt className="stat__label">Total</dt>
          <dd className="stat__value">{accounts.total}</dd>
        </div>
      </dl>
    </section>
  )
}

export default AccountTotals
