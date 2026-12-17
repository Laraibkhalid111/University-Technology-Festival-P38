import Festival, { FESTIVAL_ID, toPublicFestival } from "../../models/admin/Festival.js";
import Event, { toEventView } from "../../models/organizer/Event.js";
import { HttpError } from "../../middleware/errors.js";
import { readSnapshot } from "../../services/festivalWrites.js";
import { createEvent, publishEvent, unpublishEvent, updateEvent } from "../../services/eventWrites.js";
import { EDITABLE_FIELDS, EVENT_FIELDS, readEventFields } from "../../utils/eventInput.js";
import { countByState } from "../../utils/state.js";
import { FieldErrors, escapeRegExp, isDuplicateKeyError, readBody } from "../../utils/validation.js";

// Organizer event endpoints. Every record is loaded by the signed-in organizer's ID and
// the event code, so another organizer's events (including drafts) are never visible
// or changeable here: they answer 404 like a missing record.

const festivalOrNull = (festival) => (festival ? toPublicFestival(festival) : null);

// ORGANIZER DASHBOARD: stored clock and owned event counts by state, including zeros.
export const getOrganizerDashboardController = async (req, res) => {
  const data = await readSnapshot(async (session) => {
    const festival = await Festival.findById(FESTIVAL_ID).session(session);
    const events = await Event.find({ ownerId: req.user._id })
      .select("published openingMinute closingMinute")
      .session(session);
    return {
      festival: festivalOrNull(festival),
      events: countByState(events, festival?.clockMinute ?? 0),
    };
  });
  return res.status(200).json(data);
};

// MANAGE EVENTS: owned events, searched by title or code (trimmed, case-insensitive,
// literal substring). Sorted by code as text.
export const listOwnedEventsController = async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const filter = { ownerId: req.user._id };
  if (q) {
    const pattern = new RegExp(escapeRegExp(q), "i");
    filter.$or = [{ title: pattern }, { code: pattern }];
  }
  const data = await readSnapshot(async (session) => {
    const festival = await Festival.findById(FESTIVAL_ID).session(session);
    const events = await Event.find(filter).sort({ code: 1 }).session(session);
    const clock = festival?.clockMinute ?? 0;
    return { festival: festivalOrNull(festival), items: events.map((e) => toEventView(e, clock)), total: events.length };
  });
  return res.status(200).json(data);
};

export const getOwnedEventController = async (req, res) => {
  const data = await readSnapshot(async (session) => {
    const festival = await Festival.findById(FESTIVAL_ID).session(session);
    const event = await Event.findOne({ code: req.params.code, ownerId: req.user._id }).session(session);
    return { festival, event };
  });
  if (!data.event) throw new HttpError(404, `Event ${req.params.code} was not found among your events.`);
  return res.status(200).json({
    festival: festivalOrNull(data.festival),
    event: toEventView(data.event, data.festival?.clockMinute ?? 0),
  });
};

// Create Event: every field is required. Ownership comes from the session, never the body.
export const createEventController = async (req, res) => {
  const body = readBody(req.body, EVENT_FIELDS);
  const errors = new FieldErrors();
  const values = readEventFields(body, EVENT_FIELDS, errors);
  errors.throwIfAny();
  try {
    const { event, festival } = await createEvent(req.user._id, values);
    return res
      .status(201)
      .json({ message: `Event ${event.code} created as a draft.`, event: toEventView(event, festival.clockMinute) });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new HttpError(409, `The code ${values.code} is already in use. Choose another code.`, {
        code: "This code is already in use.",
      });
    }
    throw error;
  }
};

// Save: only the changed editable fields are sent. Code, owner and publication cannot be set.
export const updateEventController = async (req, res) => {
  const body = readBody(req.body, EDITABLE_FIELDS);
  const fields = Object.keys(body);
  const errors = new FieldErrors();
  if (fields.length === 0) errors.add("title", "There are no changes to save.");
  const values = readEventFields(body, fields, errors);
  errors.throwIfAny();
  const { event, festival } = await updateEvent(req.user._id, req.params.code, values);
  return res.status(200).json({ message: `Event ${event.code} saved.`, event: toEventView(event, festival.clockMinute) });
};

function rejectBody(body) {
  if (body && typeof body === "object" && Object.keys(body).length > 0) {
    throw new HttpError(400, "This action takes no fields.");
  }
}

export const publishEventController = async (req, res) => {
  rejectBody(req.body);
  const { event, festival } = await publishEvent(req.user._id, req.params.code);
  return res.status(200).json({ message: `Event ${event.code} published.`, event: toEventView(event, festival.clockMinute) });
};

export const unpublishEventController = async (req, res) => {
  rejectBody(req.body);
  const { event, festival } = await unpublishEvent(req.user._id, req.params.code);
  return res
    .status(200)
    .json({ message: `Event ${event.code} unpublished and returned to Draft.`, event: toEventView(event, festival.clockMinute) });
};
