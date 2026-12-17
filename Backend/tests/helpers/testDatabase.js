import crypto from "node:crypto";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

import { isSameDatabaseTarget } from "../../utils/env.js";

// Tests never use MONGODB_URI. They use TEST_MONGODB_URI if set, otherwise a temporary
// in-memory replica set. Each run gets its own uniquely named database, dropped afterwards.

dotenv.config({ quiet: true });

let replSet = null;
let target = null;

export async function connectTestDatabase() {
  const externalUri = String(process.env.TEST_MONGODB_URI ?? "").trim();

  if (externalUri && isSameDatabaseTarget(externalUri, process.env.MONGODB_URI)) {
    throw new Error("Refusing to run tests: TEST_MONGODB_URI is the same as MONGODB_URI.");
  }

  let uri = externalUri;
  if (!uri) {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: "wiredTiger" },
    });
    uri = replSet.getUri();
  }

  const dbName = `fifth_dimension_test_${crypto.randomBytes(6).toString("hex")}`;
  target = { uri, dbName };
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 15000 });
  // Build unique indexes before any test relies on them (as connection.js does).
  await Promise.all(Object.values(mongoose.connection.models).map((model) => model.init()));
}

// Empties every collection in the isolated test database between tests.
export async function clearTestDatabase() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

export async function disconnectTestDatabase() {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
  if (replSet) {
    await replSet.stop();
    replSet = null;
  }
}

// Simulates a server restart: closes every connection, then connects again to the same
// isolated database and rebuilds indexes, as connection.js does on startup.
export async function reconnectTestDatabase() {
  await mongoose.disconnect();
  await mongoose.connect(target.uri, { dbName: target.dbName, serverSelectionTimeoutMS: 15000 });
  await Promise.all(Object.values(mongoose.connection.models).map((model) => model.init()));
}
