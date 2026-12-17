import express from "express";

import {
  advanceClockController,
  configureFestivalController,
  getAdminDashboardController,
  updateFestivalController,
} from "../../controllers/admin/festivalController.js";
import { authenticate, authorize } from "../../middleware/auth.js";

const router = express.Router();
const adminOnly = [authenticate, authorize("Administrator")];

router.get("/admin/dashboard", ...adminOnly, getAdminDashboardController);

router.put("/admin/festival", ...adminOnly, configureFestivalController);

router.patch("/admin/festival", ...adminOnly, updateFestivalController);

router.post("/admin/festival/advance-clock", ...adminOnly, advanceClockController);

export default router;
