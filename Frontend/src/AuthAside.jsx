// The ink panel beside Sign In and Register. Decorative context only: the form beside
// it carries every label and action.
function AuthAside() {
  return (
    <aside className="auth__aside" aria-label="About the festival">
      <p className="auth__brand">University Technology <em>Festival</em></p>
      <ul className="auth__points">
        <li>Three days of workshops and competitions.</li>
        <li>Browse published events and their registration deadlines.</li>
        <li>Public registration creates participant accounts.</li>
      </ul>
    </aside>
  )
}

export default AuthAside
