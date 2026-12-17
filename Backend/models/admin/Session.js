import mongoose from "mongoose";

// One row per sign-in. Sign Out sets revokedAt, so a copied cookie stops working at once.
// Only a SHA-256 digest of the session ID is stored.
const sessionSchema = new mongoose.Schema(
  {
    tokenDigest: { type: String, required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    // MongoDB removes expired sessions automatically.
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const Session = mongoose.model("Session", sessionSchema);

export default Session;
