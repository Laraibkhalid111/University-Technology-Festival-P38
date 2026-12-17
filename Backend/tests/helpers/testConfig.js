// Configuration used by tests. The secret is generated per run and never stored.
import crypto from "node:crypto";

export const TEST_ORIGIN = "http://localhost:5173";

export const testConfig = {
  mongoUri: "mongodb://unused-in-tests",
  port: 0,
  nodeEnv: "test",
  isProduction: false,
  accessTokenSecret: crypto.randomBytes(48).toString("hex"),
  appOrigins: [TEST_ORIGIN],
};
