import express from "express";

import { getOrganizerDashboardController } from "../../controllers/organizer/dashboardController.js";
import { authenticate, authorize } from "../../middleware/auth.js";

const router = express.Router();

router.get("/organizer/dashboard", authenticate, authorize("Organizer"), getOrganizerDashboardController);

export default router;
