import mongoose from "mongoose";

const { Schema } = mongoose;
const ref = (model) => ({ type: Schema.Types.ObjectId, ref: model, required: true });
const text = { type: String, required: true, trim: true };
const minute = { type: Number, required: true };
const competition = { event: ref("Event"), code: text };
const context = { ...competition, team: ref("Team"), teamName: text, recipient: ref("User"), minute };

const team = new Schema({
  ...competition, name: text, captain: ref("User"),
  members: { type: [ref("User")], validate: (ids) => ids.length >= 1 && ids.length <= 5 },
  status: { type: String, enum: ["Unregistered", "Waiting", "Confirmed"], default: "Unregistered" },
});
team.index({ event: 1, members: 1 }, { unique: true });

const invitation = new Schema({
  ...context, sender: ref("User"), resolvedMinute: Number,
  outcome: { type: String, enum: ["Pending", "Accepted", "Declined", "Revoked", "Expired"], default: "Pending" },
});
invitation.index({ team: 1, recipient: 1 }, {
  unique: true, partialFilterExpression: { outcome: "Pending" },
});

const notice = new Schema({
  ...competition, recipient: ref("User"), minute,
  team: { type: Schema.Types.ObjectId, ref: "Team" }, teamName: String,
  invitation: { type: Schema.Types.ObjectId, ref: "Invitation", required() { return !this.entry && !this.allocationAudit && !this.cancellationAudit && !this.publication && !this.appeal; } },
  entry: { type: Schema.Types.ObjectId, ref: "Entry", required() { return !this.invitation && !this.allocationAudit && !this.cancellationAudit && !this.publication && !this.appeal; } },
  allocationAudit: { type: Schema.Types.ObjectId, ref: "Audit" },
  cancellationAudit: { type: Schema.Types.ObjectId, ref: "Audit" },
  publication: { type: Schema.Types.ObjectId, ref: "Publication" },
  appeal: { type: Schema.Types.ObjectId, ref: "Appeal" },
  reason: String, action: text, read: { type: Boolean, default: false },
});
for (const source of ["invitation", "entry", "allocationAudit", "cancellationAudit", "publication", "appeal"]) {
  notice.index({ [source]: 1, action: 1, recipient: 1 }, {
    unique: true, partialFilterExpression: { [source]: { $exists: true } },
  });
}

export const Team = mongoose.model("Team", team);
export const Invitation = mongoose.model("Invitation", invitation);
export const Notice = mongoose.model("Notice", notice);
