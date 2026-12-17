// Display helpers for event values. Values always come from the server.

const rupees = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

// 7000 → "PKR 7,000"; 0 → "PKR 0".
export function formatFee(fee) {
  return `PKR ${rupees.format(fee)}`
}

// Capacity with its entry unit: one entry is a workshop attendee or a competition team.
export function formatCapacity(capacity, entryUnit) {
  const singular = { attendees: 'attendee', teams: 'team' }[entryUnit] ?? entryUnit
  return `${capacity} ${capacity === 1 ? singular : entryUnit}`
}
