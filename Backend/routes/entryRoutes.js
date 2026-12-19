import express from "express";
import { authenticate, authorize } from "../middleware/auth.js";
import { inspect, registrations, submit, withdraw } from "../services/entries.js";
import { transactionId } from "../services/operations.js";

const router = express.Router();
const participant = [authenticate, authorize("Participant")];

router.get("/participant/entries", ...participant, async (req, res) => {
  res.json(await registrations(req.user._id));
});

router.post("/participant/events/:code/entries", ...participant, async (req, res) => {
  res.status(201).json(await submit(req.user, req.params.code, req.body?.teamId, transactionId(req)));
});

router.get("/organizer/events/:code/entries", authenticate, authorize("Organizer"), async (req, res) => {
  res.json(await inspect(req.user._id, req.params.code));
});

router.post("/entries/:id/withdraw", authenticate, authorize("Participant", "Organizer"), async (req, res) => {
  const entry = await withdraw(req.user, req.params.id, req.body?.reason, transactionId(req));
  if (req.user.role === "Organizer") {
    const { invoice, balanceVoided, refundEntitlement, ...view } = entry.toObject?.() ?? entry;
    return res.json(view);
  }
  res.json(entry);
});

export default router;
