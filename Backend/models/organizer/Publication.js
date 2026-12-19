import mongoose from "mongoose";

const { Schema } = mongoose;
const rankingRow = new Schema({
  entry: { type: Schema.Types.ObjectId, ref: "Entry", required: true },
  teamName: { type: String, required: true },
  sequence: { type: Number, required: true },
  sums: {
    design: { type: Number, required: true },
    execution: { type: Number, required: true },
    impact: { type: Number, required: true },
  },
  rank: { type: Number, required: true },
  score: { type: String, required: true },
}, { _id: false });

const publication = new Schema({
  event: { type: Schema.Types.ObjectId, ref: "Event", required: true, immutable: true },
  version: { type: Number, min: 1, required: true, validate: Number.isSafeInteger, immutable: true },
  minute: { type: Number, required: true, immutable: true },
  rows: { type: [rankingRow], required: true, immutable: true },
});
publication.index({ event: 1, version: -1 }, { unique: true });
export default mongoose.model("Publication", publication);
