import mongoose from "mongoose";

const { Schema } = mongoose;
const refund = new Schema({
  _id: String,
  entry: { type: Schema.Types.ObjectId, ref: "Entry", required: true, index: true },
  amount: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  actor: { type: Schema.Types.ObjectId, ref: "User", required: true },
  minute: { type: Number, required: true },
});

export default mongoose.model("Refund", refund);
