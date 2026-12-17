import Festival, { FESTIVAL_ID } from "../../models/admin/Festival.js";
import Event, { toEventView } from "../../models/organizer/Event.js";
import { HttpError } from "../../middleware/errors.js";
import { readSnapshot } from "../../services/festivalWrites.js";
import { EVENT_STATES, eventState } from "../../utils/state.js";
import { escapeRegExp } from "../../utils/validation.js";

// Administrator inspection of every event, drafts included. Read-only: there is no
// administrator route that changes an event.

const withOrganizer = (event, clock) => ({ ...toEventView(event, clock), organizer: event.ownerId?.name ?? null });

export const listAllEventsController = async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const state = typeof req.query.state === "string" ? req.query.state.trim() : "";
  if (state && !EVENT_STATES.includes(state)) {
    throw new HttpError(400, `State must be one of: ${EVENT_STATES.join(", ")}.`);
  }
  const filter = {};
  if (q) {
    const pattern = new RegExp(escapeRegExp(q), "i");
    filter.$or = [{ title: pattern }, { code: pattern }];
  }
  const data = await readSnapshot(async (session) => {
    const festival = await Festival.findById(FESTIVAL_ID).session(session);
    const events = await Event.find(filter).sort({ code: 1 }).populate("ownerId", "name").session(session);
    const clock = festival?.clockMinute ?? 0;
    const items = events
      .filter((event) => !state || eventState(event, clock) === state)
      .map((event) => withOrganizer(event, clock));
    return { items, total: items.length };
  });
  return res.status(200).json(data);
};

export const getAnyEventController = async (req, res) => {
  const data = await readSnapshot(async (session) => {
    const festival = await Festival.findById(FESTIVAL_ID).session(session);
    const event = await Event.findOne({ code: req.params.code }).populate("ownerId", "name").session(session);
    return { festival, event };
  });
  if (!data.event) throw new HttpError(404, `Event ${req.params.code} was not found.`);
  return res.status(200).json({ event: withOrganizer(data.event, data.festival?.clockMinute ?? 0) });
};
