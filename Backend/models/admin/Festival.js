import mongoose from "mongoose";

import { formatFestivalMinute, festivalDays, parseFestivalDate } from "../../utils/clock.js";

// The festival is a single record with a fixed ID. It holds the configuration and the
// stored festival clock, which changes only through the administrator's Advance Clock.
export const FESTIVAL_ID = "festival";
export const PROFILE_ID = "P38";

const festivalSchema = new mongoose.Schema(
  {
    _id: { type: String, default: FESTIVAL_ID },
    title: { type: String, required: true, trim: true },
    profileId: { type: String, required: true, default: PROFILE_ID, enum: [PROFILE_ID], immutable: true },
    // Pakistan calendar date "YYYY-MM-DD"; days two and three are derived from it.
    firstDate: {
      type: String,
      required: true,
      validate: { validator: (value) => parseFestivalDate(value) !== null, message: "Invalid first date." },
    },
    // Stored festival clock in whole epoch minutes (Pakistan time is applied when shown).
    clockMinute: {
      type: Number,
      required: true,
      validate: { validator: Number.isInteger, message: "The festival clock must be a whole minute." },
    },
    // Set permanently by the first successful event publication (Phase 4).
    datesLocked: { type: Boolean, required: true, default: false },
    // Increased first in every festival or event write transaction, so concurrent
    // writes are serialized and always see current data.
    revision: { type: Number, required: true, default: 0 },
  },
  { timestamps: true }
);

// Public view of the festival: what Home and the dashboards show.
export function toPublicFestival(festival) {
  return {
    title: festival.title,
    profileId: festival.profileId,
    firstDate: festival.firstDate,
    days: festivalDays(festival.firstDate),
    clock: formatFestivalMinute(festival.clockMinute),
    clockMinute: festival.clockMinute,
  };
}

// Administrator view adds the permanent date lock.
export function toAdminFestival(festival) {
  return { ...toPublicFestival(festival), datesLocked: festival.datesLocked };
}

const Festival = mongoose.model("Festival", festivalSchema);

export default Festival;
