import mongoose from "mongoose";

const { Schema } = mongoose;
const id = Schema.Types.ObjectId;
export const ACTIVE = ["Waiting", "Confirmed"];
const invoice = new Schema({
  originalFee: { type: Number, required: true },
  confirmedMinute: { type: Number, required: true },
  openingMinute: { type: Number, required: true },
  closingMinute: { type: Number, required: true },
  discountPercent: { type: Number, required: true, enum: [0, 15] },
  charge: { type: Number, required: true, min: 0 },
  settled: { type: Boolean, required: true },
}, { _id: false });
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
  invoice,
  balanceVoided: Boolean,
  refundEntitlement: { type: Number, min: 0, validate: Number.isSafeInteger },
  status: { type: String, enum: [...ACTIVE, "Withdrawn", "Expired"], required: true },
  reason: String,
});
entry.index({ event: 1, members: 1 }, {
  unique: true, partialFilterExpression: { status: { $in: ACTIVE } },
});
entry.index({ status: 1, event: 1 });
export default mongoose.model("Entry", entry);
