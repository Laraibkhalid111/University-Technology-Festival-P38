import express from "express";

import { getAnyEventController, listAllEventsController } from "../../controllers/admin/eventController.js";
import { authenticate, authorize } from "../../middleware/auth.js";

const router = express.Router();

router.get("/admin/events", authenticate, authorize("Administrator"), listAllEventsController);

router.get("/admin/events/:code", authenticate, authorize("Administrator"), getAnyEventController);

export default router;
