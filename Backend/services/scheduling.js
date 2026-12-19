import Audit from "../models/admin/Audit.js";
import Operation from "../models/admin/Operation.js";
import Event from "../models/organizer/Event.js";
import Venue from "../models/admin/Venue.js";
import User from "../models/admin/User.js";
import Entry from "../models/participant/Entry.js";
import { Notice } from "../models/participant/teams.js";
import { HttpError } from "../middleware/errors.js";
import { festivalDays } from "../utils/clock.js";
import { FieldErrors, readBody, requiredText } from "../utils/validation.js";
import { getFestival, readSnapshot, withFestivalTransaction } from "./festivalWrites.js";
import { allocationView, conflicts, rejectConflicts, requireSeats, seatsRequired } from "./commitments.js";
import { recordAudit } from "./audit.js";
import { once } from "./operations.js";
import { settle } from "./entries.js";

export const venueView = ({ _id, code, name, seats }) => ({ id: String(_id), code, name, seats });
const clockTime = /^(?:09|1[0-7]):(?:00|30)$|^18:00$/;
const oid = /^[0-9a-f]{24}$/i;

export function readVenueInput(input) {
  const body = readBody(input, ["code", "name", "seats"]);
  const errors = new FieldErrors();
  const code = requiredText(body.code, "code", "Venue code", errors);
  const name = requiredText(body.name, "name", "Venue name", errors);
  if (!Number.isSafeInteger(body.seats) || body.seats < 1) errors.add("seats", "Enter a positive whole seat count.");
  errors.throwIfAny();
  return { code, name, seats: body.seats };
}

function readScheduleInput(input) {
  const body = readBody(input, ["version", "allocation", "judgeIds"]);
  if (!Number.isSafeInteger(body.version) || body.version < 0) {
    throw new HttpError(400, "Send the current nonnegative allocation version.");
  }
  const values = { version: body.version };
  if (body.allocation !== undefined) {
    const { venueId, day, start, end } = readBody(body.allocation, ["venueId", "day", "start", "end"]);
    if (typeof venueId !== "string" || !oid.test(venueId)) throw new HttpError(400, "Choose a valid venue.");
    if (typeof day !== "string") throw new HttpError(400, "Choose a festival day.");
    if ([start, end].some(time => typeof time !== "string" || !clockTime.test(time)) || start >= end) {
      throw new HttpError(400, "Use hour or half-hour times from 09:00 to 18:00 PKT, with end after start.");
    }
    values.allocation = { venueId: venueId.toLowerCase(), day, start, end };
  }
  if (body.judgeIds !== undefined) {
    if (!Array.isArray(body.judgeIds) || body.judgeIds.length > 3 ||
        body.judgeIds.some(id => typeof id !== "string" || !oid.test(id))) {
      throw new HttpError(400, "Choose up to three existing judges.");
    }
    values.judgeIds = body.judgeIds.map(id => id.toLowerCase()).sort();
    if (new Set(values.judgeIds).size !== values.judgeIds.length) {
      throw new HttpError(400, "Assigned judges must be distinct.");
    }
  }
  if (!values.allocation && !values.judgeIds) throw new HttpError(400, "Supply an allocation or judge assignments.");
  return values;
}

function scheduleView(event, venue) {
  const allocation = allocationView(event.allocation, venue);
  return {
    version: event.allocationVersion, format: event.format, capacity: event.capacity,
    requiredSeats: seatsRequired(event),
    allocation: allocation && { ...allocation, venueId: String(event.allocation.venue) },
    judgeIds: event.judgeIds.map(String),
    judgesLocked: event.judgesLockedMinute != null,
  };
}

async function ownedEvent(actor, code, session) {
  const event = await Event.findOne({ ownerId: actor, code }).session(session);
  if (!event) throw new HttpError(404, "Event not found among your events.");
  return event;
}

export function getSchedule(actor, code) {
  return readSnapshot(async session => {
    const event = await ownedEvent(actor, code, session);
    const festival = await getFestival(session);
    const venues = await Venue.find().sort({ code: 1 }).session(session);
    const judges = event.format === "Competition"
      ? await User.find({ role: "Judge" }).select("name").sort({ name: 1, _id: 1 }).session(session)
      : [];
    return {
      ...scheduleView(event, venues.find(venue => venue._id.equals(event.allocation?.venue))),
      days: festivalDays(festival.firstDate), venues: venues.map(venueView),
      judges: judges.map(({ id, name }) => ({ id, name })),
    };
  });
}

export function saveSchedule(actor, code, input, key) {
  const values = readScheduleInput(input);
  return withFestivalTransaction(async (festival, session) => {
    const event = await ownedEvent(actor._id, code, session);
    return once({ key, actor: actor._id, operation: "schedule", input: { code, ...values } }, session, async () => {
      const oldVenue = event.allocation && await Venue.findById(event.allocation.venue).session(session);
      const before = scheduleView(event, oldVenue);
      if (values.version !== before.version) {
        throw new HttpError(409, "The allocation changed. Load its current version before trying again.", undefined, {
          code: "OBSOLETE_ALLOCATION", current: before,
        });
      }
      if (event.cancellation) throw new HttpError(409, "A canceled event cannot be scheduled.");
      const proposed = values.allocation;
      if (proposed && !festivalDays(festival.firstDate).includes(proposed.day)) {
        throw new HttpError(400, "The selected date is not a festival day.");
      }
      const venue = proposed ? await Venue.findById(proposed.venueId).session(session) : oldVenue;
      if (proposed && !venue) throw new HttpError(404, "Venue not found.");
      const allocation = proposed && { venue: venue._id, day: proposed.day, start: proposed.start, end: proposed.end };
      const nextAllocation = allocation || event.allocation;
      const judgeIds = values.judgeIds ?? before.judgeIds;
      if (event.format !== "Competition" && values.judgeIds !== undefined) {
        throw new HttpError(400, "Only competitions have assigned judges.");
      }
      if (nextAllocation && event.format === "Competition" && judgeIds.length !== 3) {
        throw new HttpError(409, "A scheduled competition requires three distinct judges.");
      }
      if (judgeIds.length && await User.countDocuments({ _id: { $in: judgeIds }, role: "Judge" }).session(session) !== judgeIds.length) {
        throw new HttpError(400, "Every selected account must be an existing judge.");
      }
      if (nextAllocation) requireSeats(event, venue);
      const moved = allocation && (!event.allocation || !event.allocation.venue.equals(allocation.venue) ||
        event.allocation.day !== allocation.day || event.allocation.start !== allocation.start ||
        event.allocation.end !== allocation.end);
      if (moved && event.attendance) throw new HttpError(409, "Attendance has opened; the venue and session are locked.");
      const judgesChanged = judgeIds.length !== before.judgeIds.length || judgeIds.some(id => !before.judgeIds.includes(id));
      if (judgesChanged && event.judgesLockedMinute != null) {
        throw new HttpError(409, "Judge assignments are locked after the first submitted evaluation.");
      }
      if (!moved && !judgesChanged) return before;
      const members = await Entry.distinct("members", { event: event._id, status: "Confirmed" }).session(session);
      rejectConflicts(await conflicts(event, nextAllocation, members, judgeIds, session, true));

      if (moved) {
        // Cycle a real document write, even when the requested allocation keeps the same venue.
        await Venue.updateOne({ _id: venue._id }, { $inc: { revision: 1 } }, { session });
        event.allocation = allocation;
      }
      event.judgeIds = judgeIds;
      event.allocationVersion++;
      await event.save({ session });

      const after = scheduleView(event, venue);
      const action = moved ? (before.allocation ? "Moved" : "Allocated") : "Judges assigned";
      const judges = await User.find({ _id: { $in: [...before.judgeIds, ...after.judgeIds] } }).select("name").session(session);
      const names = new Map(judges.map(judge => [judge.id, judge.name]));
      const withNames = view => ({ ...view, judgeNames: view.judgeIds.map(id => names.get(id) ?? id) });
      const audit = await recordAudit({ event, action, actor, minute: festival.clockMinute,
        before: withNames(before), after: withNames(after) }, session);
      if (moved && members.length) {
        await Notice.insertMany(members.map(recipient => ({
          event: event._id, code: event.code, recipient, minute: festival.clockMinute,
          action, allocationAudit: audit._id,
        })), { session });
      }
      if (moved) await settle(festival.clockMinute, session);
      return after;
    });
  });
}

export async function listVenues() {
  return (await Venue.find().sort({ code: 1 })).map(venueView);
}

export function saveVenue(actor, id, values, key) {
  if (id && !oid.test(id)) throw new HttpError(400, "Invalid venue ID.");
  async function save() {
    return withFestivalTransaction((_festival, session) =>
      once({ key, actor, operation: id ? "update venue" : "create venue", input: { id, ...values } }, session, async () => {
        const venue = id ? await Venue.findById(id).session(session) : new Venue();
        if (!venue) throw new HttpError(404, "Venue not found.");
        if (id && values.seats < venue.seats) {
          const events = await Event.find({ "allocation.venue": venue._id }).session(session);
          for (const event of events) requireSeats(event, values);
        }
        venue.set(values);
        // Force an update even when an administrator sends identical field values.
        if (id) await Venue.updateOne({ _id: venue._id }, { $inc: { revision: 1 } }, { session });
        await venue.save({ session });
        return venueView(venue);
      }), { allowUnconfigured: true });
  }
  return save().catch(async error => {
    if (error.code !== 11000) throw error;
    // Before festival setup, concurrent receipt creation can race on the unique key.
    // Replay a successfully committed receipt, if any; the transaction already rolled back.
    if (key && await Operation.exists({ _id: key })) return save();
    throw new HttpError(409, "Venue code is already in use.");
  });
}

export async function allocationAudit(code, action) {
  return Audit.find({ ...(code && { code }), ...(action && { action }) }).sort({ minute: -1, _id: -1 }).lean();
}
