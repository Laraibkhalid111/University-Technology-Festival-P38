export default function SessionTime({ allocation }) {
  if (!allocation) return 'Unscheduled'
  return <>{allocation.day} · {allocation.start}–{allocation.end} PKT · {allocation.venue.name}</>
}
