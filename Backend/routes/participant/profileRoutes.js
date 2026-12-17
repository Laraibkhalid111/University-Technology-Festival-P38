import express from "express";

import {
  getParticipantDashboardController,
  getProfileController,
  updateProfileController,
} from "../../controllers/participant/profileController.js";
import { authenticate, authorize } from "../../middleware/auth.js";

const router = express.Router();

router.get("/participant/dashboard", authenticate, authorize("Participant"), getParticipantDashboardController);

router.get("/participant/profile", authenticate, authorize("Participant"), getProfileController);

router.patch("/participant/profile", authenticate, authorize("Participant"), updateProfileController);

export default router;
