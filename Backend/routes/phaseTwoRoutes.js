import express from "express";
import { authenticate, authorize } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { readBody } from "../utils/validation.js";
import { getAttendance, changeAttendance } from "../services/attendance.js";
import { cancelEvent } from "../services/cancellation.js";
import { decidePayment, financialReport, pendingPayments, refundEntry, statement, submitPayment } from "../services/finance.js";
import Audit from "../models/admin/Audit.js";
import { transactionId } from "../services/operations.js";

const router = express.Router();
const participant = [authenticate, authorize("Participant")];
const organizer = [authenticate, authorize("Organizer")];
const admin = [authenticate, authorize("Administrator")];

function query(req, name) {
  const value = req.query[name];
  if (value !== undefined && typeof value !== "string") throw new HttpError(400, "Send " + name + " at most once.");
  return value;
}
router.get("/participant/entries/:id/statement", ...participant, async (req, res) =>
  res.json(await statement(req.user, { id: req.params.id })));
router.post("/participant/entries/:id/payments", ...participant, async (req, res) =>
  res.status(201).json(await submitPayment(req.user, req.params.id,
    readBody(req.body, ["reference", "amount"]), transactionId(req))));
router.get("/admin/payments", ...admin, async (_req, res) => res.json(await pendingPayments()));
router.put("/admin/payments/:id/decision", ...admin, async (req, res) =>
  res.json(await decidePayment(req.user, req.params.id, readBody(req.body, ["decision", "reason"]), transactionId(req))));
router.get("/admin/financial-history", ...admin, async (req, res) => {
  const id = query(req, "entry"), reference = query(req, "reference");
  if (Boolean(id) === (reference !== undefined)) throw new HttpError(400, "Search by entry ID or payment reference.");
  res.json(await statement(req.user, { id, reference }));
});
router.post("/admin/entries/:id/refunds", ...admin, async (req, res) =>
  res.status(201).json(await refundEntry(req.user, req.params.id, readBody(req.body, ["amount"]).amount, transactionId(req))));
router.get("/admin/financial-report", ...admin, async (req, res) =>
  res.json(await financialReport({ organizer: query(req, "organizer"), code: query(req, "event") })));
router.get("/admin/audit", ...admin, async (req, res) => {
  const code = query(req, "event"), action = query(req, "action");
  res.json({ items: await Audit.find({ ...(code && { code }), ...(action && { action }) }).sort({ minute: -1, _id: -1 }).lean() });
});
router.post("/admin/events/:code/cancel", ...admin, async (req, res) =>
  res.json(await cancelEvent(req.user, req.params.code, transactionId(req))));
router.get("/organizer/events/:code/attendance", ...organizer, async (req, res) =>
  res.json(await getAttendance(req.user, req.params.code)));
for (const action of ["open", "record", "finalize"]) {
  router.post("/organizer/events/:code/attendance/" + action, ...organizer, async (req, res) =>
    res.json(await changeAttendance(req.user, req.params.code, action,
      readBody(req.body ?? {}, action === "record" ? ["member", "decision"] : []), transactionId(req))));
}
export default router;
