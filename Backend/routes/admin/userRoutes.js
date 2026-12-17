import express from "express";

import { createUserController, listUsersController } from "../../controllers/admin/userController.js";
import { authenticate, authorize } from "../../middleware/auth.js";

const router = express.Router();

router.get("/admin/users", authenticate, authorize("Administrator"), listUsersController);

router.post("/admin/users", authenticate, authorize("Administrator"), createUserController);

export default router;
