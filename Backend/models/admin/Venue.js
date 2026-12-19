import mongoose from "mongoose";

const venue = new mongoose.Schema({
  code: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  seats: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  // Also written by an allocation so capacity changes and bookings serialize.
  revision: { type: Number, default: 0, select: false },
});

export default mongoose.model("Venue", venue);
