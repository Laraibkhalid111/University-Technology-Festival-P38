import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "../../app.js";
import { testConfig } from "../helpers/testConfig.js";
import { assertTransactionSupport } from "../../utils/database.js";
import { connectTestDatabase, disconnectTestDatabase } from "../helpers/testDatabase.js";

describe("with a connected replica-set database", () => {
  const app = createApp({ config: testConfig });

  beforeAll(connectTestDatabase);
  afterAll(disconnectTestDatabase);

  it("reports ready on GET /api/health", async () => {
    const response = await request(app).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ready", database: "connected", transactions: true });
  });

  it("confirms transaction support", async () => {
    await expect(assertTransactionSupport(mongoose.connection)).resolves.toBeUndefined();
  });

  it("commits a real transaction", async () => {
    const probes = mongoose.connection.db.collection("phase1_probe");
    await probes.insertOne({ name: "setup" });

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await probes.insertOne({ name: "committed" }, { session });
      });
    } finally {
      await session.endSession();
    }

    expect(await probes.countDocuments({ name: "committed" })).toBe(1);
  });

  it("rolls back every write when a transaction fails", async () => {
    const probes = mongoose.connection.db.collection("phase1_probe");
    const before = await probes.countDocuments();

    const session = await mongoose.startSession();
    try {
      await expect(
        session.withTransaction(async () => {
          await probes.insertOne({ name: "rolled-back" }, { session });
          throw new Error("rejected change");
        })
      ).rejects.toThrow("rejected change");
    } finally {
      await session.endSession();
    }

    expect(await probes.countDocuments()).toBe(before);
    expect(await probes.countDocuments({ name: "rolled-back" })).toBe(0);
  });
});
