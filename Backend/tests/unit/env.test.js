import { describe, expect, it } from "vitest";

import { isSameDatabaseTarget, readConfig } from "../../utils/env.js";

const validUri = "mongodb://127.0.0.1:27017/fifth?replicaSet=rs0";
const validSecret = "s".repeat(40);
const validEnv = {
  MONGODB_URI: validUri,
  ACCESS_TOKEN_SECRET: validSecret,
  APP_ORIGIN: "http://localhost:5173",
};

function problemsFor(env) {
  try {
    readConfig(env);
    return [];
  } catch (error) {
    return error.problems;
  }
}

describe("readConfig", () => {
  it("accepts a valid configuration and defaults the port to 3000", () => {
    const config = readConfig(validEnv);
    expect(config).toEqual({
      mongoUri: validUri,
      port: 3000,
      nodeEnv: "development",
      isProduction: false,
      accessTokenSecret: validSecret,
      appOrigins: ["http://localhost:5173"],
    });
  });

  it("uses a configured port and production mode", () => {
    const config = readConfig({ ...validEnv, PORT: "8080", NODE_ENV: "production" });
    expect(config.port).toBe(8080);
    expect(config.isProduction).toBe(true);
  });

  it("requires an ACCESS_TOKEN_SECRET of at least 32 characters", () => {
    const message = "ACCESS_TOKEN_SECRET must be at least 32 characters long.";
    expect(problemsFor({ ...validEnv, ACCESS_TOKEN_SECRET: "" })).toContain(message);
    expect(problemsFor({ ...validEnv, ACCESS_TOKEN_SECRET: "x".repeat(31) })).toContain(message);
    expect(problemsFor({ ...validEnv, ACCESS_TOKEN_SECRET: "x".repeat(32) })).toEqual([]);
  });

  it("requires APP_ORIGIN and accepts a comma-separated list", () => {
    expect(problemsFor({ ...validEnv, APP_ORIGIN: " " })).toContain(
      "APP_ORIGIN is required (comma-separated list of allowed site origins)."
    );
    const config = readConfig({ ...validEnv, APP_ORIGIN: "http://localhost:5173, https://fest.example.com" });
    expect(config.appOrigins).toEqual(["http://localhost:5173", "https://fest.example.com"]);
  });

  it.each(["localhost:5173", "https://fest.example.com/", "https://fest.example.com/app", "ftp://x.com"])(
    "rejects APP_ORIGIN entry %s",
    (origin) => {
      expect(problemsFor({ ...validEnv, APP_ORIGIN: origin })).toContain(
        "APP_ORIGIN entries must be origins such as https://example.com, with no path."
      );
    }
  );

  it("does not include the token secret in error messages", () => {
    const problems = problemsFor({ ...validEnv, ACCESS_TOKEN_SECRET: "short-secret-value", PORT: "x" });
    expect(problems.join(" ")).not.toContain("short-secret-value");
  });

  it("requires MONGODB_URI", () => {
    expect(problemsFor({})).toContain("MONGODB_URI is required.");
    expect(problemsFor({ MONGODB_URI: "   " })).toContain("MONGODB_URI is required.");
  });

  it("rejects a URI that is not a MongoDB URI", () => {
    expect(problemsFor({ MONGODB_URI: "http://example.com" })).toContain(
      "MONGODB_URI must start with mongodb:// or mongodb+srv://."
    );
  });

  it.each(["0", "65536", "abc", "30.5", "-1"])("rejects invalid PORT %s", (port) => {
    expect(problemsFor({ MONGODB_URI: validUri, PORT: port })).toContain(
      "PORT must be a whole number from 1 to 65535."
    );
  });

  it("rejects a test database identical to the application database", () => {
    expect(
      problemsFor({ MONGODB_URI: validUri, TEST_MONGODB_URI: ` ${validUri.toUpperCase()} ` })
    ).toContain("TEST_MONGODB_URI must not point to the same database as MONGODB_URI.");
  });

  it("does not include URI values in error messages", () => {
    // Built at runtime so repository secret scans do not flag this made-up value.
    const secretUri = ["mongodb://user", "secret-password@host/db"].join(":");
    const problems = problemsFor({ MONGODB_URI: secretUri, TEST_MONGODB_URI: secretUri, PORT: "x" });
    expect(problems.join(" ")).not.toContain("secret-password");
  });
});

describe("isSameDatabaseTarget", () => {
  it("ignores query options, trailing slashes and case", () => {
    expect(isSameDatabaseTarget("mongodb://H/db?retryWrites=true", "mongodb://h/db/")).toBe(true);
  });

  it("treats different database names as different targets", () => {
    expect(isSameDatabaseTarget("mongodb://h/live", "mongodb://h/test")).toBe(false);
  });

  it("never matches blank values", () => {
    expect(isSameDatabaseTarget("", "")).toBe(false);
    expect(isSameDatabaseTarget(undefined, undefined)).toBe(false);
  });
});
