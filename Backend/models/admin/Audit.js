import mongoose from "mongoose";

const audit = new mongoose.Schema({
  event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
  code: { type: String, required: true },
  action: { type: String, required: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  actorName: { type: String, required: true },
  minute: { type: Number, required: true },
  before: { type: mongoose.Schema.Types.Mixed, default: null },
  after: { type: mongoose.Schema.Types.Mixed, default: null },
});

audit.index({ code: 1, action: 1, minute: -1 });
export default mongoose.model("Audit", audit);
