import express from "express";

import { getEventController, listEventsController } from "../../controllers/public/eventController.js";

const router = express.Router();

router.get("/events", listEventsController);

router.get("/events/:code", getEventController);

export default router;
