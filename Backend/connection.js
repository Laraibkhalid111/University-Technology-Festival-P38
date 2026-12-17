import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mongoose from "mongoose";

import { createApp } from "./app.js";
import { readConfig } from "./utils/env.js";
import { assertTransactionSupport } from "./utils/database.js";

dotenv.config({ quiet: true });

const backendDir = path.dirname(fileURLToPath(import.meta.url));

async function start() {
  // 1. Validate the environment before touching the database.
  let config;
  try {
    config = readConfig();
  } catch (error) {
    console.error(error.message);
    for (const problem of error.problems ?? []) {
      console.error(`- ${problem}`);
    }
    console.error("Copy Backend/.env.example to Backend/.env and fill in the values.");
    process.exit(1);
  }

  // 2. In production Express also serves the built frontend when one exists next to it
  //    (single-host deployment). Without it, for example on Render with the frontend on
  //    Vercel, the server runs as an API only.
  let frontendDist = null;
  if (config.isProduction) {
    const candidate = path.resolve(backendDir, "../Frontend/dist");
    if (fs.existsSync(path.join(candidate, "index.html"))) {
      frontendDist = candidate;
    } else {
      console.log("No Frontend/dist build found: serving the API only.");
    }
  }

  // 3. Connect, confirm transaction support and build indexes before accepting requests.
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 15000 });
  await assertTransactionSupport(mongoose.connection);
  await Promise.all(Object.values(mongoose.connection.models).map((model) => model.init()));
  console.log("Connected to MongoDB");

  // 4. Only now start listening.
  const app = createApp({ config, frontendDist });
  // Listen on every interface so hosting platforms (Render) can route to the port.
  const server = app.listen(config.port, "0.0.0.0", (error) => {
    if (error) {
      console.error(`Could not listen on port ${config.port}: ${error.message}`);
      process.exit(1);
    }
    console.log(`Server listening on port ${config.port} (${config.nodeEnv})`);
  });

  const shutdown = () => {
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start().catch((error) => {
  console.error(`Server failed to start: ${error.message}`);
  process.exit(1);
});
