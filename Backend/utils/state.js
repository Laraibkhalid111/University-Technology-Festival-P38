// Event state from one stored festival clock snapshot. Never from real time, and never
// stored: it is always derived when a record is read.

export const EVENT_STATES = ["Draft", "Upcoming", "Open", "Closed"];

export function eventState(event, clockMinute) {
  if (!event.published) return "Draft";
  if (clockMinute < event.openingMinute) return "Upcoming";
  if (clockMinute < event.closingMinute) return "Open";
  return "Closed";
}

// Counts of the given events by state, including zeros, plus a total.
export function countByState(events, clockMinute) {
  const counts = Object.fromEntries(EVENT_STATES.map((state) => [state, 0]));
  for (const event of events) counts[eventState(event, clockMinute)] += 1;
  counts.total = events.length;
  return counts;
}
