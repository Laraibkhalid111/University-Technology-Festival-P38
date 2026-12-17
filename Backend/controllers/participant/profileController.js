import Festival, { FESTIVAL_ID, toPublicFestival } from "../../models/admin/Festival.js";
import { toPublicUser } from "../../models/admin/User.js";
import { readOpenEvents } from "../../services/catalog.js";
import { readSnapshot } from "../../services/festivalWrites.js";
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

// PARTICIPANT DASHBOARD: personal details, the stored festival clock and the published
// events that are Open at that clock, with links to their details.
export const getParticipantDashboardController = async (req, res) => {
  const data = await readSnapshot(async (session) => {
    const festival = await Festival.findById(FESTIVAL_ID).session(session);
    const openEvents = await readOpenEvents(festival, session);
    return { festival: festival ? toPublicFestival(festival) : null, openEvents };
  });
  return res.status(200).json({ user: toPublicUser(req.user), ...data });
};
