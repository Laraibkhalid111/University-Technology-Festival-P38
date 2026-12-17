import express from "express";

import {
  createEventController,
  getOrganizerDashboardController,
  getOwnedEventController,
  listOwnedEventsController,
  publishEventController,
  unpublishEventController,
  updateEventController,
} from "../../controllers/organizer/eventController.js";
import { authenticate, authorize } from "../../middleware/auth.js";

const router = express.Router();
const organizerOnly = [authenticate, authorize("Organizer")];

router.get("/organizer/dashboard", ...organizerOnly, getOrganizerDashboardController);

router.get("/organizer/events", ...organizerOnly, listOwnedEventsController);

router.post("/organizer/events", ...organizerOnly, createEventController);

router.get("/organizer/events/:code", ...organizerOnly, getOwnedEventController);

router.patch("/organizer/events/:code", ...organizerOnly, updateEventController);

router.post("/organizer/events/:code/publish", ...organizerOnly, publishEventController);

router.post("/organizer/events/:code/unpublish", ...organizerOnly, unpublishEventController);

export default router;
