import express from "express";

import {
  meController,
  registerController,
  signInController,
  signOutController,
} from "../../controllers/public/authController.js";
import { authenticate } from "../../middleware/auth.js";

const router = express.Router();

router.post("/auth/register", registerController);

router.post("/auth/signin", signInController);

router.post("/auth/signout", signOutController);

router.get("/auth/me", authenticate, meController);

export default router;
