// Event state badge. The word is always shown; colour is never the only signal.
function StateBadge({ state }) {
  return <span className={`badge badge--${state.toLowerCase()}`}>{state}</span>
}

export default StateBadge
