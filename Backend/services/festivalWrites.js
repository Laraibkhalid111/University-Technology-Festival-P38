import mongoose from "mongoose";
import { processClosings } from "./entryTransitions.js";

import Festival, { FESTIVAL_ID } from "../models/admin/Festival.js";
import { HttpError } from "../middleware/errors.js";
import { festivalDays, firstDateMidnightMinute, formatFestivalMinute } from "../utils/clock.js";
import { isDuplicateKeyError } from "../utils/validation.js";

// Every change to the festival goes through here. Writes run in MongoDB transactions:
// the first operation increases the festival revision, which makes concurrent writers
// conflict, so MongoDB retries them with fresh data. A rejected change throws, which
// rolls back everything in the transaction.

export const NOT_CONFIGURED_MESSAGE = "The festival has not been configured yet.";
export const DATES_LOCKED_MESSAGE =
  "The festival dates are locked because an event has been published. Only the title can change.";

export async function getFestival(session = null) {
  return await Festival.findById(FESTIVAL_ID).session(session);
}

// Runs work(festival, session) inside a transaction that holds the festival revision.
// Phase 4 event writes use the same function, so they serialize with festival edits.
export async function withFestivalTransaction(work, { allowUnconfigured = false } = {}) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      const festival = await Festival.findOneAndUpdate(
        { _id: FESTIVAL_ID },
        { $inc: { revision: 1 } },
        { returnDocument: "after", session }
      );
      if (!festival && !allowUnconfigured) {
        throw new HttpError(409, NOT_CONFIGURED_MESSAGE);
      }
      result = await work(festival, session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

// First-time setup: title, first date and the initial festival clock. Allowed once.
export async function configureFestival({ title, firstDate, clockMinute }) {
  try {
    return await Festival.create({ _id: FESTIVAL_ID, title, firstDate, clockMinute });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new HttpError(409, "The festival is already configured. Use Save to change the title or first date.");
    }
    throw error;
  }
}

// Every event, including drafts, must close strictly before 00:00 on the first date.
// A first-date change that would break that rule for any existing event is rejected.
async function assertEventsFitFirstDate(firstDate, session) {
  const midnight = firstDateMidnightMinute(firstDate);
  const blocking = await mongoose.connection
    .collection("events")
    .findOne({ closingMinute: { $gte: midnight } }, { session, projection: { code: 1 } });
  if (blocking) {
    throw new HttpError(
      409,
      `This First Date would make event ${blocking.code} close on or after the festival starts. ` +
        "Every event must close before 00:00 on the first festival date.",
      { firstDate: "Choose a later first date or reschedule the affected events first." }
    );
  }
  const allocated = await mongoose.connection.collection("events").findOne({
    "allocation.day": { $exists: true, $nin: festivalDays(firstDate) },
  }, { session, projection: { code: 1 } });
  if (allocated) throw new HttpError(409, "The proposed dates exclude the allocation for " + allocated.code + ".");
}

// Save: the title can always change; the first date only while the dates are unlocked.
export async function updateFestival(changes) {
  return await withFestivalTransaction(async (festival, session) => {
    if (changes.firstDate !== undefined && changes.firstDate !== festival.firstDate) {
      if (festival.datesLocked) {
        throw new HttpError(409, DATES_LOCKED_MESSAGE, { firstDate: DATES_LOCKED_MESSAGE });
      }
      await assertEventsFitFirstDate(changes.firstDate, session);
      festival.firstDate = changes.firstDate;
    }
    if (changes.title !== undefined) {
      festival.title = changes.title;
    }
    await festival.save({ session });
    return festival;
  });
}

// Advance Clock: only to a strictly later minute. A single advance may jump any distance.
export async function advanceClock(clockMinute) {
  return await withFestivalTransaction(async (festival, session) => {
    if (clockMinute <= festival.clockMinute) {
      const current = formatFestivalMinute(festival.clockMinute).replace("T", " ");
      const reason = `Festival Clock must be later than the current festival clock (${current} PKT).`;
      throw new HttpError(400, reason, { clock: reason });
    }
    await processClosings(festival.clockMinute, clockMinute, session);
    festival.clockMinute = clockMinute;
    await festival.save({ session });
    return festival;
  });
}

// Permanently locks the festival dates. Called by the first successful event
// publication (Phase 4) inside that publication's own transaction, so a failed
// publication leaves the dates unlocked. There is no way to unlock.
export async function lockFestivalDates(session) {
  await Festival.updateOne({ _id: FESTIVAL_ID }, { $set: { datesLocked: true } }, { session });
}

// Runs read-only work(session) against one consistent snapshot, so the clock and the
// records shown with it in a response always belong together.
export async function readSnapshot(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(
      async () => {
        result = await work(session);
      },
      { readConcern: { level: "snapshot" } }
    );
    return result;
  } finally {
    await session.endSession();
  }
}
