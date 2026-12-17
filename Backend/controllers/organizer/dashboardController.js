import Festival, { FESTIVAL_ID, toPublicFestival } from "../../models/admin/Festival.js";

// ORGANIZER DASHBOARD: the stored festival clock. Owned event counts arrive in Phase 4.
export const getOrganizerDashboardController = async (req, res) => {
  const festival = await Festival.findById(FESTIVAL_ID);
  return res.status(200).json({ festival: festival ? toPublicFestival(festival) : null });
};
