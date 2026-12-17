// Display helpers for festival time. Festival time is always Pakistan time and comes
// from the server's stored clock. The browser's own clock and time zone are never used.

export const FESTIVAL_TIME_ZONE = 'Asia/Karachi'

const clockDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: FESTIVAL_TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
})
const clockTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: FESTIVAL_TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
// Calendar dates ("YYYY-MM-DD") are formatted as UTC dates so no zone can shift the day.
const dayLong = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
})
const dayParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric',
})

function dateFromDay(day) {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, date))
}

// Stored clock (epoch minutes) → { date: 'Saturday 1 May 2027', time: '09:00' }.
export function formatClock(clockMinute) {
  const instant = new Date(clockMinute * 60000)
  return { date: clockDate.format(instant).replace(',', ''), time: clockTime.format(instant) }
}

// "2027-05-20" → "Thursday 20 May 2027".
export function formatDay(day) {
  return dayLong.format(dateFromDay(day)).replace(',', '')
}

// Three festival days → "20–22 May 2027", "30 April – 2 May 2027" or "31 December 2027 – 2 January 2028".
export function formatDayRange(days) {
  const first = Object.fromEntries(dayParts.formatToParts(dateFromDay(days[0])).map((p) => [p.type, p.value]))
  const last = Object.fromEntries(dayParts.formatToParts(dateFromDay(days[days.length - 1])).map((p) => [p.type, p.value]))
  if (first.year !== last.year) {
    return `${first.day} ${first.month} ${first.year} – ${last.day} ${last.month} ${last.year}`
  }
  if (first.month !== last.month) {
    return `${first.day} ${first.month} – ${last.day} ${last.month} ${last.year}`
  }
  return `${first.day}–${last.day} ${last.month} ${last.year}`
}

const eventTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: FESTIVAL_TIME_ZONE, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

// Event times (epoch minutes) → "Wed 5 May 2027, 10:00" in Pakistan time.
export function formatEventTime(minute) {
  return eventTime.format(new Date(minute * 60000)).replace(/^(\w+),/, '$1')
}
