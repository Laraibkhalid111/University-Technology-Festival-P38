import Event from "../models/organizer/Event.js";
import Venue from "../models/admin/Venue.js";
import { requireSeats } from "./commitments.js";
import { HttpError } from "../middleware/errors.js";
import { firstDateMidnightMinute, formatFestivalMinute } from "../utils/clock.js";
import { ALWAYS_EDITABLE, LABELS } from "../utils/eventInput.js";
import { findOverlapViolation } from "../utils/overlap.js";
import { eventState } from "../utils/state.js";
import { lockFestivalDates, withFestivalTransaction } from "./festivalWrites.js";

// Every event write runs inside withFestivalTransaction: the first operation increases
// the festival revision, so event and festival writes are serialized. Data is read after
// that, inside the same transaction. Any rejection throws, which aborts the transaction
// and leaves every record, the date lock and all counts exactly as they were. MongoDB's
// withTransaction retries transient write conflicts with fresh reads.

const showMinute = (minute) => `${formatFestivalMinute(minute).replace("T", " ")} PKT`;

// Opening < Closing < 00:00 on the first festival date (Pakistan time), for every event.
function assertSchedule(event, festival) {
  if (event.openingMinute >= event.closingMinute) {
    throw new HttpError(400, "Opening Time must be before Closing Time.", {
      closingTime: "Closing Time must be later than Opening Time.",
    });
  }
  if (event.closingMinute >= firstDateMidnightMinute(festival.firstDate)) {
    const reason = `Closing Time must be before 00:00 on ${festival.firstDate}, the first festival date.`;
    throw new HttpError(400, reason, { closingTime: reason });
  }
}

// P38: among one organizer's published workshops, at most two registration windows may
// be open at any one instant, across the whole calendar. The candidate is counted once;
// its own stored version is excluded. Competitions and drafts take no place.
async function assertWorkshopLimit(event, session) {
  const others = await Event.find({
    ownerId: event.ownerId,
    format: "Workshop",
    published: true,
    cancellation: { $exists: false },
    code: { $ne: event.code },
  })
    .select("code openingMinute closingMinute")
    .session(session);
  const violation = findOverlapViolation([...others, event]);
  if (violation) {
    throw new HttpError(
      409,
      `At most two of your published workshops may be open for registration at any one instant. ` +
        `From ${showMinute(violation.minute)}, ${violation.codes.join(", ")} would all be open.`
    );
  }
}

async function findOwnedEvent(ownerId, code, session) {
  const event = await Event.findOne({ code, ownerId }).session(session);
  if (!event) throw new HttpError(404, `Event ${code} was not found among your events.`);
  if (event.cancellation) throw new HttpError(409, "A canceled event cannot be reopened or edited.");
  return event;
}

// Create Event: always a draft owned by the signed-in organizer.
export async function createEvent(ownerId, values) {
  return await withFestivalTransaction(async (festival, session) => {
    const event = new Event({ ...values, ownerId, published: false });
    assertSchedule(event, festival);
    if (await Event.exists({ code: values.code }).session(session)) {
      throw new HttpError(409, `The code ${values.code} is already in use. Choose another code.`, {
        code: "This code is already in use.",
      });
    }
    await event.save({ session });
    return { event, festival };
  });
}

// Save: drafts may change any editable field, including rescheduling. A published event
// before opening is fully revalidated. Once a published event has opened (Open or
// Closed), only Title and Description may change.
export async function updateEvent(ownerId, code, values) {
  return await withFestivalTransaction(async (festival, session) => {
    const event = await findOwnedEvent(ownerId, code, session);
    const state = eventState(event, festival.clockMinute);
    if (state === "Open" || state === "Closed") {
      const fieldMap = { openingMinute: "openingTime", closingMinute: "closingTime" };
      const blocked = Object.keys(values)
        .map((key) => fieldMap[key] ?? key)
        .filter((field) => !ALWAYS_EDITABLE.includes(field));
      if (blocked.length > 0) {
        const reason = `Event ${code} is ${state}. After a published event opens, only Title and Description can change.`;
        throw new HttpError(
          409,
          reason,
          Object.fromEntries(blocked.map((field) => [field, `${LABELS[field]} can no longer change.`]))
        );
      }
    }

    const formatChanged = values.format !== undefined && values.format !== event.format;
    event.set(values);
    if (formatChanged && event.format === "Workshop") {
      if (event.judgeIds.length) event.allocationVersion++;
      event.judgeIds = [];
    }
    if (event.allocation && (formatChanged || "capacity" in values)) {
      const venue = await Venue.findById(event.allocation.venue).session(session).orFail();
      requireSeats(event, venue);
      if (event.format === "Competition" && event.judgeIds.length !== 3) {
        throw new HttpError(409, "A scheduled competition requires three distinct judges.");
      }
    }
    assertSchedule(event, festival);
    const affectsWindows = ["format", "openingMinute", "closingMinute"].some((key) => key in values);
    if (event.published && event.format === "Workshop" && affectsWindows) {
      await assertWorkshopLimit(event, session);
    }
    await event.save({ session });
    return { event, festival };
  });
}

// Publish: only a draft, only before its opening time. The first successful publication
// permanently locks the festival dates in this same transaction.
export async function publishEvent(ownerId, code) {
  return await withFestivalTransaction(async (festival, session) => {
    const event = await findOwnedEvent(ownerId, code, session);
    if (event.published) throw new HttpError(409, `Event ${code} is already published.`);
    if (festival.clockMinute >= event.openingMinute) {
      throw new HttpError(
        409,
        `Event ${code} can be published only before its Opening Time (${showMinute(event.openingMinute)}). ` +
          "Reschedule the draft to a later Opening Time first."
      );
    }
    assertSchedule(event, festival);
    event.published = true;
    if (event.format === "Workshop") await assertWorkshopLimit(event, session);
    await event.save({ session });
    if (!festival.datesLocked) {
      await lockFestivalDates(session);
      festival.datesLocked = true;
    }
    return { event, festival };
  });
}

// Unpublish: only before opening. The event returns to Draft and immediately releases
// its workshop place. The festival date lock is never undone.
export async function unpublishEvent(ownerId, code) {
  return await withFestivalTransaction(async (festival, session) => {
    const event = await findOwnedEvent(ownerId, code, session);
    if (!event.published) throw new HttpError(409, `Event ${code} is not published.`);
    if (festival.clockMinute >= event.openingMinute) {
      throw new HttpError(
        409,
        `Event ${code} can be unpublished only before its Opening Time (${showMinute(event.openingMinute)}).`
      );
    }
    event.published = false;
    await event.save({ session });
    return { event, festival };
  });
}
