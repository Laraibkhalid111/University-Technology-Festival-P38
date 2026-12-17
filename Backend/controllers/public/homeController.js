import Festival, { FESTIVAL_ID, toPublicFestival } from "../../models/admin/Festival.js";
import { readHomeEvents } from "../../services/catalog.js";
import { readSnapshot } from "../../services/festivalWrites.js";

// HOME: festival title, dates, profile ID and the stored festival clock, the total of
// published events and up to three linked registration deadlines after the clock.
export const getHomeController = async (req, res) => {
  const data = await readSnapshot(async (session) => {
    const festival = await Festival.findById(FESTIVAL_ID).session(session);
    const { publishedTotal, deadlines } = await readHomeEvents(festival, session);
    return { festival: festival ? toPublicFestival(festival) : null, publishedTotal, deadlines };
  });
  return res.status(200).json(data);
};
