import Festival, { FESTIVAL_ID, toPublicFestival } from "../../models/admin/Festival.js";
import { toPublicUser } from "../../models/admin/User.js";
import { FieldErrors, readBody, requiredText } from "../../utils/validation.js";

// MY PROFILE: participants see their own details and may change only name and university.

export const getProfileController = async (req, res) => {
  return res.status(200).json({ user: toPublicUser(req.user) });
};

export const updateProfileController = async (req, res) => {
  const body = readBody(req.body, ["name", "university"]);
  const errors = new FieldErrors();
  const changes = {};
  if ("name" in body) changes.name = requiredText(body.name, "name", "Name", errors);
  if ("university" in body) {
    changes.university = requiredText(body.university, "university", "University", errors);
  }
  if (Object.keys(changes).length === 0) {
    errors.add("name", "Send a new name or university.");
  }
  errors.throwIfAny();

  // Always the signed-in account: there is no way to address another user here.
  req.user.set(changes);
  await req.user.save();
  return res.status(200).json({ message: "Profile saved.", user: toPublicUser(req.user) });
};

// PARTICIPANT DASHBOARD: the stored festival clock. Open events arrive in Phase 4–5.
export const getParticipantDashboardController = async (req, res) => {
  const festival = await Festival.findById(FESTIVAL_ID);
  return res.status(200).json({ festival: festival ? toPublicFestival(festival) : null });
};
