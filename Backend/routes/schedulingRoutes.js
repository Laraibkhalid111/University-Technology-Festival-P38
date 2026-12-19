import express from "express";
import { authenticate, authorize } from "../middleware/auth.js";
import { toPublicFestival } from "../models/admin/Festival.js";
import { readProgram } from "../services/catalog.js";
import { transactionId } from "../services/operations.js";
import { allocationAudit, getSchedule, listVenues, readVenueInput, saveSchedule, saveVenue } from "../services/scheduling.js";
import { HttpError } from "../middleware/errors.js";

const router = express.Router();
const admin = [authenticate, authorize("Administrator")];
const organizer = [authenticate, authorize("Organizer")];

router.get("/program", async (_req, res) => {
  const { festival, items } = await readProgram();
  res.json({ festival: festival ? toPublicFestival(festival) : null, items });
});
router.get("/admin/venues", ...admin, async (_req, res) => {
  res.json({ items: await listVenues() });
});
router.post("/admin/venues", ...admin, async (req, res) => {
  res.status(201).json(await saveVenue(req.user._id, null, readVenueInput(req.body), transactionId(req)));
});
router.put("/admin/venues/:id", ...admin, async (req, res) => {
  res.json(await saveVenue(req.user._id, req.params.id, readVenueInput(req.body), transactionId(req)));
});
router.get("/admin/allocation-audit", ...admin, async (req, res) => {
  const { event, action } = req.query;
  if ([event, action].some(value => value !== undefined && typeof value !== "string")) {
    throw new HttpError(400, "Send at most one event and action filter.");
  }
  res.json({ items: await allocationAudit(event, action) });
});
router.get("/organizer/events/:code/schedule", ...organizer, async (req, res) => {
  res.json(await getSchedule(req.user._id, req.params.code));
});
router.put("/organizer/events/:code/schedule", ...organizer, async (req, res) => {
  res.json(await saveSchedule(req.user, req.params.code, req.body, transactionId(req)));
});

export default router;
