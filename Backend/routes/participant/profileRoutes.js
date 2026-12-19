import express from "express";
import { changeTeam, overview, markRead } from "../../services/teams.js";

import {
  getParticipantDashboardController,
  getProfileController,
  updateProfileController,
} from "../../controllers/participant/profileController.js";
import { authenticate, authorize } from "../../middleware/auth.js";

const router = express.Router();

const teams = express.Router();
router.use("/participant/teams", authenticate, authorize("Participant"), teams);
teams.get("/", async (req, res) => res.json(await overview(req.user._id)));
teams.post("/", async (req, res) => {
  res.status(201).json(await changeTeam(req.user._id, "create", null, req.body));
});
for (const action of ["invite", "leave", "transfer", "accept", "decline", "revoke"]) {
  const prefix = ["accept", "decline", "revoke"].includes(action) ? "/invitations" : "";
  teams.post(`${prefix}/:id/${action}`, async (req, res) => {
    res.json(await changeTeam(req.user._id, action, req.params.id, req.body));
  });
}
teams.patch("/notices/:id/read", async (req, res) => {
  res.json(await markRead(req.user._id, req.params.id));
});

router.get("/participant/dashboard", authenticate, authorize("Participant"), getParticipantDashboardController);

router.get("/participant/profile", authenticate, authorize("Participant"), getProfileController);

router.patch("/participant/profile", authenticate, authorize("Participant"), updateProfileController);

export default router;
