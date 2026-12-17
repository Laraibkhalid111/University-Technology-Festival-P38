import express from "express";

import { getHomeController } from "../../controllers/public/homeController.js";

const router = express.Router();

router.get("/home", getHomeController);

export default router;
