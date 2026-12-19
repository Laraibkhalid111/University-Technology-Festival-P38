import crypto from "node:crypto";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

import { localDatabaseOptions, localDatabaseUri } from "../../utils/localDatabase.js";

// Tests never use MONGODB_URI. They use TEST_MONGODB_URI if set, otherwise a temporary
// in-memory replica set. Each run gets its own uniquely named database, dropped afterwards.

let replSet = null;
let target = null;

export async function connectTestDatabase() {
  const externalUri = String(process.env.TEST_MONGODB_URI ?? "").trim();

  let uri = externalUri && localDatabaseUri(externalUri, "TEST_MONGODB_URI");
  if (!uri) {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, ip: "127.0.0.1", storageEngine: "wiredTiger" },
    });
    uri = replSet.getUri();
  }

  const dbName = `fifth_dimension_test_${crypto.randomBytes(6).toString("hex")}`;
  target = { uri, dbName };
  await mongoose.connect(uri, { ...localDatabaseOptions, dbName });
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
  await mongoose.connect(target.uri, { ...localDatabaseOptions, dbName: target.dbName });
  await Promise.all(Object.values(mongoose.connection.models).map((model) => model.init()));
}
