import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "../../app.js";
import { testConfig } from "../helpers/testConfig.js";

// These tests need no database: this file never connects one.

describe("API routing and errors", () => {
  const app = createApp({ config: testConfig });

  it("reports unavailable on GET /api/health without a database", async () => {
    const response = await request(app).get("/api/health");
    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      status: "unavailable",
      database: "disconnected",
      transactions: false,
    });
  });

  it("answers unknown API routes with a JSON 404", async () => {
    const response = await request(app).get("/api/does-not-exist");
    expect(response.status).toBe(404);
    expect(response.headers["content-type"]).toMatch(/application\/json/);
    expect(response.body).toEqual({ message: "API route not found." });
  });

  it("rejects malformed JSON with a 400 and a reason", async () => {
    const response = await request(app)
      .post("/api/health")
      .set("Content-Type", "application/json")
      .send("{not json");
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: "The request body is not valid JSON." });
  });

  it("rejects bodies over the size limit with a 413", async () => {
    const response = await request(app)
      .post("/api/health")
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ text: "x".repeat(200 * 1024) }));
    expect(response.status).toBe(413);
    expect(response.body).toEqual({ message: "The request body is too large." });
  });

  it("does not advertise Express", async () => {
    const response = await request(app).get("/api/health");
    expect(response.headers["x-powered-by"]).toBeUndefined();
  });
});

describe("production frontend serving", () => {
  let distDir;
  let app;

  beforeAll(() => {
    distDir = fs.mkdtempSync(path.join(os.tmpdir(), "fifth-dist-"));
    fs.writeFileSync(path.join(distDir, "index.html"), "<!doctype html><title>SPA</title>");
    fs.writeFileSync(path.join(distDir, "app.js"), "console.log('asset')");
    app = createApp({ config: testConfig, frontendDist: distDir });
  });

  afterAll(() => {
    fs.rmSync(distDir, { recursive: true, force: true });
  });

  it.each(["/", "/events", "/events/A10", "/admin/users"])(
    "serves index.html for the deep link %s",
    async (url) => {
      const response = await request(app).get(url);
      expect(response.status).toBe(200);
      expect(response.text).toContain("<title>SPA</title>");
    }
  );

  it("serves built static assets", async () => {
    const response = await request(app).get("/app.js");
    expect(response.status).toBe(200);
    expect(response.text).toContain("asset");
  });

  it("still answers unknown API routes with JSON, not index.html", async () => {
    const response = await request(app).get("/api/events/unknown/route");
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: "API route not found." });
  });
});
