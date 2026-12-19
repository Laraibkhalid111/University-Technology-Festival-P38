import mongoose from "mongoose";

const { Schema } = mongoose;
const id = Schema.Types.ObjectId;
export const ACTIVE = ["Waiting", "Confirmed"];
const entry = new Schema({
  event: { type: id, ref: "Event", required: true, immutable: true },
  code: { type: String, required: true, immutable: true },
  team: { type: id, ref: "Team", immutable: true },
  teamName: { type: String, immutable: true },
  captain: { type: id, ref: "User", immutable: true },
  members: { type: [{ type: id, ref: "User" }], immutable: true, validate(ids) {
    return new Set(ids.map(String)).size === ids.length && (this.team
      ? ids.length >= 3 && ids.length <= 5 && ids.includes(this.captain)
      : ids.length === 1 && !this.captain);
  } },
  division: { type: String, enum: ["A", "C", "B"], required: true, immutable: true },
  sequence: { type: Number, required: true, immutable: true, unique: true },
  submittedMinute: { type: Number, required: true, immutable: true },
  confirmedMinute: Number,
  status: { type: String, enum: [...ACTIVE, "Withdrawn", "Expired"], required: true },
  reason: String,
});
entry.index({ event: 1, members: 1 }, {
  unique: true, partialFilterExpression: { status: { $in: ACTIVE } },
});
export default mongoose.model("Entry", entry);
