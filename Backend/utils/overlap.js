// P38 publication constraint: among one organizer's published workshops, at most two
// registration windows may be open at any one instant, across the whole calendar.
//
// A window [opening, closing) is open from its opening minute until just before its
// closing minute, so a window that closes at minute m and one that opens at minute m
// never overlap. The sweep turns each window into an opening (+1) and a closing (-1),
// sorts them by minute with closings before openings at the same minute, and tracks how
// many windows are open at once. This measures true simultaneity: a long window that
// meets two windows that do not meet each other is only ever open alongside one of them.

export const MAX_OPEN_WORKSHOP_WINDOWS = 2;

// windows: [{ code, openingMinute, closingMinute }]. Returns null if the limit is never
// exceeded, or { minute, codes } for the first instant at which it is.
export function findOverlapViolation(windows, limit = MAX_OPEN_WORKSHOP_WINDOWS) {
  const points = [];
  for (const window of windows) {
    points.push({ minute: window.openingMinute, delta: 1, code: window.code });
    points.push({ minute: window.closingMinute, delta: -1, code: window.code });
  }
  points.sort((a, b) => a.minute - b.minute || a.delta - b.delta);

  const open = new Set();
  for (const point of points) {
    if (point.delta < 0) {
      open.delete(point.code);
      continue;
    }
    open.add(point.code);
    if (open.size > limit) {
      return { minute: point.minute, codes: [...open].sort() };
    }
  }
  return null;
}
