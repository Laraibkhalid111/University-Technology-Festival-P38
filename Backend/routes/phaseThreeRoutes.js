import express from "express";
import { authenticate, authorize } from "../middleware/auth.js";
import { transactionId } from "../services/operations.js";
import { judgeCompetitions, writeEvaluation } from "../services/judging.js";
import { adminAppeals, listResults, memberResults, organizerResults, publicResults, publishResults,
  ruleAppeal, submitAppeal } from "../services/results.js";

const router = express.Router();
const judge = [authenticate, authorize("Judge")];
const organizer = [authenticate, authorize("Organizer")];
const participant = [authenticate, authorize("Participant")];
const admin = [authenticate, authorize("Administrator")];

router.get("/judge/competitions", ...judge, async (req, res) => res.json(await judgeCompetitions(req.user)));
router.put("/judge/competitions/:code/entries/:entry/draft", ...judge, async (req, res) =>
  res.json(await writeEvaluation(req.user, req.params.code, req.params.entry, req.body, false, transactionId(req))));
router.post("/judge/competitions/:code/entries/:entry/evaluations", ...judge, async (req, res) =>
  res.status(201).json(await writeEvaluation(req.user, req.params.code, req.params.entry, req.body, true, transactionId(req))));
router.get("/organizer/events/:code/results", ...organizer, async (req, res) => res.json(await organizerResults(req.user, req.params.code)));
router.post("/organizer/events/:code/results", ...organizer, async (req, res) =>
  res.status(201).json(await publishResults(req.user, req.params.code, transactionId(req))));
router.get("/results", async (_req, res) => res.json(await listResults()));
router.get("/results/:code", async (req, res) => res.json(await publicResults(req.params.code, req.query.version)));
router.get("/participant/entries/:id/results", ...participant, async (req, res) => res.json(await memberResults(req.user, req.params.id)));
router.post("/participant/entries/:id/appeal", ...participant, async (req, res) =>
  res.status(201).json(await submitAppeal(req.user, req.params.id, req.body, transactionId(req))));
router.get("/admin/appeals", ...admin, async (_req, res) => res.json(await adminAppeals()));
router.put("/admin/appeals/:id/ruling", ...admin, async (req, res) =>
  res.json(await ruleAppeal(req.user, req.params.id, req.body, transactionId(req))));
export default router;
