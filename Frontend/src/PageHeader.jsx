// Page heading band: optional content above (breadcrumb), optional eyebrow, the exact
// P38 screen name as h1, optional lead and extra content.
function PageHeader({ eyebrow, title, lead, top, children }) {
  return (
    <header className="page-header">
      {top}
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1 id="page-heading">{title}</h1>
      {lead && <p className="lead">{lead}</p>}
      {children}
    </header>
  )
}

export default PageHeader
