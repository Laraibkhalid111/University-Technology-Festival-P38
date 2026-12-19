import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mongoose from "mongoose";

import { createApp } from "./app.js";
import { readConfig } from "./utils/env.js";
import { assertTransactionSupport } from "./utils/database.js";
import { localDatabaseOptions, localDatabaseUri } from "./utils/localDatabase.js";

const local = process.argv.includes("--local");
dotenv.config({ path: local ? ".env.task3.local" : ".env", quiet: true });

const backendDir = path.dirname(fileURLToPath(import.meta.url));

async function start() {
  // 1. Validate the environment before touching the database.
  let config;
  try {
    const env = local ? { ...process.env, NODE_ENV: "development", MONGODB_URI: process.env.TASK3_LOCAL_MONGODB_URI } : process.env;
    config = readConfig(env);
  } catch (error) {
    console.error(error.message);
    for (const problem of error.problems ?? []) {
      console.error(`- ${problem}`);
    }
    const target = local ? "Backend/.env.task3.local" : "Backend/.env";
    console.error("Configure " + target + " before starting the server.");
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
  const uri = config.isProduction ? config.mongoUri : localDatabaseUri(config.mongoUri, "MONGODB_URI");
  await mongoose.connect(uri, config.isProduction ? { serverSelectionTimeoutMS: 15000 } : localDatabaseOptions);
  await assertTransactionSupport(mongoose.connection);
  await Promise.all(Object.values(mongoose.connection.models).map((model) => model.init()));
  console.log("Connected to MongoDB");

  // 4. Only now start listening.
  const app = createApp({ config, frontendDist });
  // Listen on every interface so hosting platforms (Render) can route to the port.
  const server = app.listen(config.port, config.isProduction ? "0.0.0.0" : "127.0.0.1", (error) => {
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
