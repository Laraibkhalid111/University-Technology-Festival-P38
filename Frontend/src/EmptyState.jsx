import { IconCalendarOff } from '@tabler/icons-react'

// A friendly empty or not-found state with an optional action.
function EmptyState({ title, children, action, icon: Icon = IconCalendarOff }) {
  return (
    <div className="empty">
      <span className="icon-tile" aria-hidden="true"><Icon size={24} stroke={1.6} /></span>
      <p className="empty__title">{title}</p>
      {children && <p>{children}</p>}
      {action && <div className="actions">{action}</div>}
    </div>
  )
}

export default EmptyState
