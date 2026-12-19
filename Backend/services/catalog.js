import Festival, { FESTIVAL_ID } from "../models/admin/Festival.js";
import Event, { ENTRY_UNITS, EVENT_FORMATS, toPublicEventView } from "../models/organizer/Event.js";
import Entry from "../models/participant/Entry.js";
import Venue from "../models/admin/Venue.js";
import { allocationView } from "./commitments.js";
import { HttpError } from "../middleware/errors.js";
import { eventState } from "../utils/state.js";
import { readSnapshot } from "./festivalWrites.js";

// Public discovery (P38 page 3). Only published events are ever read here. State comes
// from the stored festival clock in the same snapshot as the events, so listings,
// details, Home and dashboards always agree.

export const PAGE_SIZE = 6;
export const PUBLIC_STATES = ["Open", "Closed", "Upcoming", "Canceled"];
// Default catalog order: Open, then Closed, then Upcoming.
const STATE_RANK = { Open: 0, Closed: 1, Upcoming: 2, Canceled: 3 };
export const SORTS = ["fee-asc", "fee-desc", "closing-asc", "closing-desc"];

// Codes are compared as text (code-unit order), so A10 comes before A2.
export const compareCodes = (a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0);

const byClosingThenCode = (a, b) => a.closingMinute - b.closingMinute || compareCodes(a, b);

// Default: state group, then earliest closing time, then code. An explicit fee or
// closing-time sort replaces the state grouping; equal values fall back to code order
// (ascending in either direction).
export function sortCatalog(items, sort = "") {
  const sorted = [...items];
  switch (sort) {
    case "fee-asc":
      return sorted.sort((a, b) => a.fee - b.fee || compareCodes(a, b));
    case "fee-desc":
      return sorted.sort((a, b) => b.fee - a.fee || compareCodes(a, b));
    case "closing-asc":
      return sorted.sort((a, b) => a.closingMinute - b.closingMinute || compareCodes(a, b));
    case "closing-desc":
      return sorted.sort((a, b) => b.closingMinute - a.closingMinute || compareCodes(a, b));
    default:
      return sorted.sort((a, b) => STATE_RANK[a.state] - STATE_RANK[b.state] || byClosingThenCode(a, b));
  }
}

// Reads one optional text query parameter. Repeated parameters are rejected.
function queryText(query, name) {
  const value = query[name];
  if (value === undefined) return "";
  if (typeof value !== "string") throw new HttpError(400, `Send ${name} at most once.`);
  return value.trim();
}

function queryChoice(query, name, label, choices) {
  const value = queryText(query, name);
  if (value && !choices.includes(value)) {
    throw new HttpError(400, `${label} must be one of: ${choices.join(", ")}.`);
  }
  return value;
}

export function readCatalogQuery(query) {
  const q = queryText(query, "q");
  const format = queryChoice(query, "format", "Format", EVENT_FORMATS);
  const state = queryChoice(query, "state", "State", PUBLIC_STATES);
  const sort = queryChoice(query, "sort", "Sort", SORTS);
  const pageText = queryText(query, "page") || "1";
  if (!/^\d+$/.test(pageText) || Number(pageText) < 1) {
    throw new HttpError(400, "Page must be a whole number of at least 1.");
  }
  return { q, format, state, sort, page: Number(pageText) };
}

// Every published event with its organizer's name, and the festival, from one snapshot.
async function readPublished(filter = {}) {
  return await readSnapshot(async (session) => {
    const festival = await Festival.findById(FESTIVAL_ID).session(session);
    const events = await Event.find({ ...filter, published: true })
      .populate("ownerId", "name")
      .session(session);
    return { festival, events };
  });
}

// EVENTS: search (trimmed, case-insensitive title substring), Format and State together,
// sort, six per page. total counts every match before the page is cut.
export async function listCatalog(options) {
  const { q, format, state, sort, page } = options;
  const { festival, events } = await readPublished();
  const clock = festival?.clockMinute ?? 0;
  const needle = q.toLowerCase();
  const matches = events
    .map((event) => toPublicEventView(event, clock))
    .filter((event) => !needle || event.title.toLowerCase().includes(needle))
    .filter((event) => !format || event.format === format)
    .filter((event) => !state || event.state === state);
  const ordered = sortCatalog(matches, sort);
  const start = (page - 1) * PAGE_SIZE;
  return {
    items: ordered.slice(start, start + PAGE_SIZE),
    total: ordered.length,
    page,
    pageSize: PAGE_SIZE,
    clockMinute: festival?.clockMinute ?? null,
  };
}

// EVENT DETAILS: published events only. Drafts are reported as not found.
export async function getPublishedEvent(code) {
  return readSnapshot(async session => {
    const festival = await Festival.findById(FESTIVAL_ID).session(session);
    const event = await Event.findOne({ code, published: true }).populate("ownerId", "name").session(session);
    if (!event) throw new HttpError(404, `Event ${code} was not found.`);
    const venue = event.allocation && await Venue.findById(event.allocation.venue).session(session);
    const occupied = await Entry.countDocuments({ event: event._id, status: "Confirmed" }).session(session);
    return { event: toPublicEventView(event, festival?.clockMinute ?? 0), clockMinute: festival?.clockMinute ?? null,
      allocation: allocationView(event.allocation, venue), remainingPlaces: event.cancellation ? 0 : event.capacity - occupied,
      ...(event.cancellation && { cancellation: event.cancellation }) };
  });
}

export function readProgram() {
  return readSnapshot(async session => {
    const festival = await Festival.findById(FESTIVAL_ID).session(session);
    const events = await Event.find({ published: true }).sort({ code: 1 }).session(session);
    const venues = await Venue.find({ _id: { $in: events.flatMap(event => event.allocation ? [event.allocation.venue] : []) } }).session(session);
    const counts = await Entry.aggregate([
      { $match: { status: "Confirmed" } }, { $group: { _id: "$event", count: { $sum: 1 } } },
    ]).session(session);
    const occupied = new Map(counts.map(({ _id, count }) => [String(_id), count]));
    return { festival, items: events.map(event => ({
      code: event.code, title: event.title, format: event.format, entryUnit: ENTRY_UNITS[event.format],
      state: eventState(event, festival?.clockMinute ?? 0),
      remainingPlaces: event.cancellation ? 0 : event.capacity - (occupied.get(event.id) ?? 0),
      ...(event.cancellation && { cancellation: event.cancellation }),
      allocation: allocationView(event.allocation, event.allocation && venues.find(venue => venue._id.equals(event.allocation.venue))),
    })) };
  });
}

// HOME: the published total and up to three events closing strictly after the clock,
// earliest first, ties by code.
export async function readHomeEvents(festival, session) {
  if (!festival) return { publishedTotal: 0, deadlines: [] };
  const events = await Event.find({ published: true }).populate("ownerId", "name").session(session);
  const clock = festival.clockMinute;
  const deadlines = events
    .filter((event) => !event.cancellation && event.closingMinute > clock)
    .map((event) => toPublicEventView(event, clock))
    .sort(byClosingThenCode)
    .slice(0, 3);
  return { publishedTotal: events.length, deadlines };
}

// PARTICIPANT DASHBOARD: published events that are Open at the stored clock.
export async function readOpenEvents(festival, session) {
  if (!festival) return [];
  const clock = festival.clockMinute;
  const events = await Event.find({
    published: true,
    cancellation: { $exists: false },
    openingMinute: { $lte: clock },
    closingMinute: { $gt: clock },
  })
    .populate("ownerId", "name")
    .session(session);
  return events
    .map((event) => toPublicEventView(event, clock))
    .filter((event) => event.state === "Open")
    .sort(byClosingThenCode);
}
