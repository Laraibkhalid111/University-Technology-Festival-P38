import mongoose from "mongoose";

const receipt = new mongoose.Schema({
  _id: String,
  actor: { type: mongoose.Schema.Types.ObjectId, required: true },
  operation: { type: String, required: true },
  request: { type: String, required: true },
  result: { type: mongoose.Schema.Types.Mixed, required: true },
});

export default mongoose.model("Operation", receipt);
