import mongoose from "mongoose";

const { Schema } = mongoose;
const ruling = new Schema({
  actor: { type: Schema.Types.ObjectId, ref: "User", required: true },
  minute: { type: Number, required: true },
  decision: { type: String, enum: ["Accepted", "Rejected"], required: true },
  reasons: { type: String, required: true },
  reviewedVersion: { type: Number, required: true },
  resultingVersion: { type: Number, required: true },
  certifiedScore: { type: Number, min: 0, max: 100, validate: Number.isInteger },
}, { _id: false });

const appeal = new Schema({
  event: { type: Schema.Types.ObjectId, ref: "Event", required: true, immutable: true },
  entry: { type: Schema.Types.ObjectId, ref: "Entry", required: true, immutable: true },
  appellant: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  criterion: { type: String, enum: ["design", "execution", "impact"], required: true, immutable: true },
  grounds: { type: String, required: true, immutable: true },
  minute: { type: Number, required: true, immutable: true },
  ruling,
});
appeal.index({ event: 1, entry: 1 }, { unique: true });
export default mongoose.model("Appeal", appeal);
