import mongoose from "mongoose";

const { Schema } = mongoose;
const payment = new Schema({
  entry: { type: Schema.Types.ObjectId, required: true, ref: "Entry", index: true },
  payer: { type: Schema.Types.ObjectId, required: true, ref: "User" },
  reference: { type: String, required: true },
  referenceKey: { type: String, required: true, unique: true, select: false },
  amount: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  status: { type: String, enum: ["Pending", "Verified", "Rejected", "Voided"], required: true },
  submittedMinute: { type: Number, required: true },
  decidedMinute: Number,
  decidedBy: { type: Schema.Types.ObjectId, ref: "User" },
  reason: String,
});

for (const status of ["Pending", "Verified"]) {
  payment.index({ entry: 1, status: 1 }, {
    unique: true, partialFilterExpression: { status }, name: "unique_" + status.toLowerCase() + "_payment",
  });
}

export default mongoose.model("Payment", payment);
