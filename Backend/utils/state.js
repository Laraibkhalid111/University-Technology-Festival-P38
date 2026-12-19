// Event state from one stored festival clock snapshot. Never from real time, and never
// stored: it is always derived when a record is read.

export const EVENT_STATES = ["Draft", "Upcoming", "Open", "Closed", "Canceled"];

export function eventState(event, clockMinute) {
  if (event.cancellation) return "Canceled";
  if (!event.published) return "Draft";
  if (clockMinute < event.openingMinute) return "Upcoming";
  if (clockMinute < event.closingMinute) return "Open";
  return "Closed";
}

// Counts of the given events by state, including zeros, plus a total.
export function countByState(events, clockMinute) {
  const counts = Object.fromEntries(EVENT_STATES.filter(state => state !== "Canceled").map(state => [state, 0]));
  for (const event of events) {
    const state = eventState(event, clockMinute);
    counts[state] = (counts[state] ?? 0) + 1;
  }
  counts.total = events.length;
  return counts;
}
