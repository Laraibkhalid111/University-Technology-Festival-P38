import { DateTime } from "luxon";

// Festival time: Pakistan (Asia/Karachi) wall-clock time, one-minute precision.
// Times are stored as whole "epoch minutes" (minutes since 1970-01-01T00:00Z).
// The real system clock is never used to decide festival time: only these helpers,
// applied to values the administrator typed, produce festival minutes.

export const FESTIVAL_ZONE = "Asia/Karachi";
export const FESTIVAL_DAYS = 3;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const DATE_FORMAT = "yyyy-MM-dd";
const DATE_TIME_FORMAT = "yyyy-MM-dd'T'HH:mm";

// Parses "YYYY-MM-DD" as a Pakistan calendar date. Returns a luxon DateTime at local
// midnight, or null if the text is malformed or names a date that does not exist
// (for example 2027-02-29 or 2027-04-31). Nothing is ever rolled over or normalized.
export function parseFestivalDate(text) {
  if (typeof text !== "string" || !DATE_PATTERN.test(text)) return null;
  const date = DateTime.fromFormat(text, DATE_FORMAT, { zone: FESTIVAL_ZONE });
  if (!date.isValid || date.toFormat(DATE_FORMAT) !== text) return null;
  return date.startOf("day");
}

// Parses "YYYY-MM-DDTHH:mm" (no seconds, no offset) as Pakistan time and returns
// epoch minutes, or null if malformed or not a real Pakistan wall-clock minute.
export function parseFestivalDateTime(text) {
  if (typeof text !== "string" || !DATE_TIME_PATTERN.test(text)) return null;
  const moment = DateTime.fromFormat(text, DATE_TIME_FORMAT, { zone: FESTIVAL_ZONE });
  if (!moment.isValid || moment.toFormat(DATE_TIME_FORMAT) !== text) return null;
  const minute = moment.toMillis() / 60000;
  return Number.isInteger(minute) ? minute : null;
}

// Epoch minutes → "YYYY-MM-DDTHH:mm" in Pakistan time.
export function formatFestivalMinute(minute) {
  return DateTime.fromMillis(minute * 60000, { zone: FESTIVAL_ZONE }).toFormat(DATE_TIME_FORMAT);
}

// The three consecutive calendar days, by calendar arithmetic (month, year and
// leap-day rollover handled by the calendar, not by adding fixed hours).
export function festivalDays(firstDate) {
  const first = parseFestivalDate(firstDate);
  if (!first) throw new Error(`Invalid festival date: ${firstDate}`);
  return Array.from({ length: FESTIVAL_DAYS }, (_, index) => first.plus({ days: index }).toFormat(DATE_FORMAT));
}

// Epoch minute of 00:00 Pakistan time on the first festival date. Event registration
// must close strictly before this minute (used from Phase 4).
export function firstDateMidnightMinute(firstDate) {
  const first = parseFestivalDate(firstDate);
  if (!first) throw new Error(`Invalid festival date: ${firstDate}`);
  return first.toMillis() / 60000;
}
