import path from "node:path";
import express from "express";
import cookieParser from "cookie-parser";

import healthRoutes from "./routes/public/healthRoutes.js";
import authRoutes from "./routes/public/authRoutes.js";
import profileRoutes from "./routes/participant/profileRoutes.js";
import entryRoutes from "./routes/entryRoutes.js";
import userRoutes from "./routes/admin/userRoutes.js";
import festivalRoutes from "./routes/admin/festivalRoutes.js";
import homeRoutes from "./routes/public/homeRoutes.js";
import publicEventRoutes from "./routes/public/eventRoutes.js";
import organizerEventRoutes from "./routes/organizer/eventRoutes.js";
import adminEventRoutes from "./routes/admin/eventRoutes.js";
import schedulingRoutes from "./routes/schedulingRoutes.js";
import phaseTwoRoutes from "./routes/phaseTwoRoutes.js";
import phaseThreeRoutes from "./routes/phaseThreeRoutes.js";
import { requireTrustedOrigin } from "./middleware/auth.js";
import { apiNotFound, errorHandler } from "./middleware/errors.js";

// Builds the Express app without connecting or listening, so tests can import it.
// config: the validated configuration from utils/env.js (secret, allowed origins, mode).
// frontendDist: folder of the built frontend. Set only in production, where Express
// serves the app on the same origin as the API.
export function createApp({ config, frontendDist = null }) {
  if (!config?.accessTokenSecret || !config?.appOrigins?.length) {
    throw new Error("createApp needs a validated config with accessTokenSecret and appOrigins.");
  }

  const app = express();
  app.disable("x-powered-by");
  app.locals.config = config;
  if (config.isProduction) {
    // Behind an HTTPS reverse proxy, trust its forwarded protocol for secure cookies.
    app.set("trust proxy", 1);
  }

  const api = express.Router();
  api.use(express.json({ limit: "100kb" }));
  api.use(cookieParser());
  api.use(requireTrustedOrigin);
  api.use(healthRoutes);
  api.use(homeRoutes);
  api.use(publicEventRoutes);
  api.use(authRoutes);
  api.use(profileRoutes);
  api.use(entryRoutes);
  api.use(userRoutes);
  api.use(festivalRoutes);
  api.use(adminEventRoutes);
  api.use(organizerEventRoutes);
  api.use(schedulingRoutes);
  api.use(phaseTwoRoutes);
  api.use(phaseThreeRoutes);
  api.use(apiNotFound);
  app.use("/api", api);

  if (frontendDist) {
    app.use(express.static(frontendDist, { index: false }));
    // SPA fallback for deep links such as /events/A10. /api is handled above.
    app.get("/{*splat}", (req, res) => {
      res.sendFile(path.join(frontendDist, "index.html"));
    });
  }

  app.use(errorHandler);
  return app;
}
