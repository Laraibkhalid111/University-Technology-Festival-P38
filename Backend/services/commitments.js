import Event from "../models/organizer/Event.js";
import Entry from "../models/participant/Entry.js";
import { HttpError } from "../middleware/errors.js";

export const seatsRequired = event => event.capacity * (event.format === "Competition" ? 5 : 1);

export function requireSeats(event, venue) {
  const seats = seatsRequired(event);
  if (venue.seats < seats) {
    throw new HttpError(409, "Venue needs " + seats + " seats for " + event.code + ".");
  }
}

export function allocationView(allocation, venue) {
  if (!allocation) return null;
  return {
    day: allocation.day, start: allocation.start, end: allocation.end,
    venue: { code: venue.code, name: venue.name },
  };
}

// Half-open intervals permit adjacent sessions. Return only event codes and kinds,
// never any identifiers from the other event's roster or judge assignment.
export async function conflicts(event, allocation, members, judges, session, includeVenue = false) {
  if (!allocation) return [];
  const nearby = await Event.find({
    _id: { $ne: event._id }, "allocation.day": allocation.day,
    "allocation.start": { $lt: allocation.end }, "allocation.end": { $gt: allocation.start },
  }).select("code allocation judgeIds").session(session).lean();
  if (!nearby.length) return [];
  const clashes = members.length ? await Entry.distinct("event", {
    event: { $in: nearby.map(item => item._id) }, status: "Confirmed", members: { $in: members },
  }).session(session) : [];
  const participantEvents = new Set(clashes.map(String));
  const judgeIds = new Set(judges.map(String));
  return nearby.flatMap(item => {
    const kinds = [];
    if (includeVenue && item.allocation.venue.equals(allocation.venue)) kinds.push("venue");
    if (participantEvents.has(String(item._id))) kinds.push("participant");
    if (item.judgeIds?.some(judge => judgeIds.has(String(judge)))) kinds.push("judge");
    return kinds.length ? [{ event: item.code, kinds }] : [];
  }).sort((a, b) => a.event.localeCompare(b.event));
}

export function rejectConflicts(records) {
  if (records.length) {
    throw new HttpError(409, "The session overlaps an existing commitment.", undefined, {
      code: "SCHEDULE_CONFLICT", conflicts: records,
    });
  }
}
