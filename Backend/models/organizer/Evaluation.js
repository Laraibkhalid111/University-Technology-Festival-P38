import mongoose from "mongoose";

const { Schema } = mongoose;
const point = { type: Number, min: 0, max: 100, validate: Number.isInteger };
const scores = new Schema({ design: point, execution: point, impact: point }, { _id: false });
const evaluation = new Schema({
  event: { type: Schema.Types.ObjectId, ref: "Event", required: true, immutable: true },
  entry: { type: Schema.Types.ObjectId, ref: "Entry", required: true, immutable: true },
  judge: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  // Version zero is a replaceable private draft. Positive versions are appended only.
  version: { type: Number, min: 0, required: true, validate: Number.isSafeInteger, immutable: true },
  minute: { type: Number, required: true },
  scores: { type: scores, required: true },
});

evaluation.index({ event: 1, judge: 1, entry: 1, version: -1 }, { unique: true });
export default mongoose.model("Evaluation", evaluation);
