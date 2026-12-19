import mongoose from "mongoose";

import { formatFestivalMinute } from "../../utils/clock.js";
import { eventState } from "../../utils/state.js";

export const EVENT_FORMATS = ["Workshop", "Competition"];
export const CODE_PATTERN = /^[A-Z0-9]+$/;
export const CAPACITY_RANGE = { min: 1, max: 22 };
export const FEE_RANGE = { min: 0, max: 7000 };
// One entry is a workshop attendee or a competition team.
export const ENTRY_UNITS = { Workshop: "attendees", Competition: "teams" };

const wholeNumberIn = ({ min, max }) => ({
  validator: (value) => Number.isInteger(value) && value >= min && value <= max,
  message: `Must be a whole number from ${min} to ${max}.`,
});

const allocation = new mongoose.Schema({
  venue: { type: mongoose.Schema.Types.ObjectId, ref: "Venue", required: true },
  day: { type: String, required: true },
  start: { type: String, required: true },
  end: { type: String, required: true },
}, { _id: false });

const { ObjectId } = mongoose.Schema.Types;
const attendanceMember = new mongoose.Schema({
  user: { type: ObjectId, ref: "User", required: true },
  decision: { type: String, enum: ["Present", "Absent"] },
}, { _id: false });
const attendanceEntry = new mongoose.Schema({
  entry: { type: ObjectId, ref: "Entry", required: true },
  captain: { type: ObjectId, ref: "User" },
  teamName: String,
  members: [attendanceMember],
}, { _id: false });
const attendance = new mongoose.Schema({
  openedMinute: { type: Number, required: true },
  finalizedMinute: Number,
  roster: [attendanceEntry],
}, { _id: false });
const cancellation = new mongoose.Schema({ minute: { type: Number, required: true } }, { _id: false });

const eventSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      validate: { validator: (value) => CODE_PATTERN.test(value), message: "Invalid code." },
    },
    // The organizer who created the event. Set from the signed-in account, never changed.
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, immutable: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 1 },
    description: { type: String, required: true, trim: true, minlength: 1 },
    format: { type: String, required: true, enum: EVENT_FORMATS },
    capacity: { type: Number, required: true, validate: wholeNumberIn(CAPACITY_RANGE) },
    fee: { type: Number, required: true, validate: wholeNumberIn(FEE_RANGE) },
    // Pakistan times as whole epoch minutes.
    openingMinute: { type: Number, required: true, validate: { validator: Number.isInteger } },
    closingMinute: { type: Number, required: true, validate: { validator: Number.isInteger } },
    published: { type: Boolean, required: true, default: false },
    allocation,
    attendance,
    judgesLockedMinute: Number,
    cancellation,
    allocationVersion: { type: Number, default: 0, min: 0 },
    judgeIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true }
);

// Supports the workshop constraint lookup (one organizer's published workshops).
eventSchema.index({ ownerId: 1, format: 1, published: 1 });
eventSchema.index({ "allocation.day": 1, "allocation.start": 1, "allocation.end": 1 });
eventSchema.index({ "allocation.venue": 1 });

// The event as the organizer and administrator see it. State is derived from the clock.
export function toEventView(event, clockMinute) {
  return {
    code: event.code,
    title: event.title,
    description: event.description,
    format: event.format,
    capacity: event.capacity,
    entryUnit: ENTRY_UNITS[event.format],
    fee: event.fee,
    openingTime: formatFestivalMinute(event.openingMinute),
    closingTime: formatFestivalMinute(event.closingMinute),
    openingMinute: event.openingMinute,
    closingMinute: event.closingMinute,
    published: event.published,
    state: eventState(event, clockMinute),
  };
}

// The event as the public sees it: published records only, with the organizer's name
// (ownerId populated with name). Never includes the owner's ID or the publication flag.
export function toPublicEventView(event, clockMinute) {
  const { published, ...view } = toEventView(event, clockMinute);
  return { ...view, organizer: event.ownerId?.name ?? null };
}

const Event = mongoose.model("Event", eventSchema);

export default Event;
