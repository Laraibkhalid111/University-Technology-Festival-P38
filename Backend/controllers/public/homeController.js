import Festival, { FESTIVAL_ID, toPublicFestival } from "../../models/admin/Festival.js";

// HOME: festival title, dates, profile ID and the stored festival clock.
// Published totals and the next registration deadlines are added with events (Phase 4–5).
export const getHomeController = async (req, res) => {
  const festival = await Festival.findById(FESTIVAL_ID);
  return res.status(200).json({ festival: festival ? toPublicFestival(festival) : null });
};
