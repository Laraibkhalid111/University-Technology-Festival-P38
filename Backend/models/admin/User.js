import mongoose from "mongoose";

export const ROLES = ["Participant", "Organizer", "Judge", "Administrator"];
export const DIVISIONS = ["A", "B", "C"];

const isParticipant = function () {
  return this.role === "Participant";
};

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    // Stored trimmed and lowercased, so uniqueness ignores case and spaces across all roles.
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    // Never returned by default. Only sign-in selects it explicitly.
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, required: true, enum: ROLES, immutable: true },
    university: { type: String, trim: true, required: isParticipant },
    division: { type: String, enum: DIVISIONS, required: isParticipant, immutable: true },
  },
  { timestamps: true }
);

// The only shape of a user that is ever sent to the browser.
export function toPublicUser(user) {
  const result = { name: user.name, email: user.email, role: user.role };
  if (user.role === "Participant") {
    result.university = user.university;
    result.division = user.division;
  }
  return result;
}

const User = mongoose.model("User", userSchema);

export default User;
