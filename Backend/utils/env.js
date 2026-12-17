// Reads and validates server configuration from environment variables.
// Never log or return the database URIs themselves: they can contain passwords.

const MONGO_URI_PATTERN = /^mongodb(\+srv)?:\/\//;
const DEFAULT_PORT = 3000;
const MIN_SECRET_LENGTH = 32;

function isOrigin(value) {
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && url.origin === value;
  } catch {
    return false;
  }
}

// Two URIs point at the same database when they match after trimming,
// dropping query options and trailing slashes, and ignoring case.
export function isSameDatabaseTarget(first, second) {
  const normalize = (uri) =>
    String(uri ?? "")
      .trim()
      .split("?")[0]
      .replace(/\/+$/, "")
      .toLowerCase();

  const a = normalize(first);
  const b = normalize(second);
  return a !== "" && a === b;
}

export function readConfig(env = process.env) {
  const problems = [];

  const mongoUri = String(env.MONGODB_URI ?? "").trim();
  if (!mongoUri) {
    problems.push("MONGODB_URI is required.");
  } else if (!MONGO_URI_PATTERN.test(mongoUri)) {
    problems.push("MONGODB_URI must start with mongodb:// or mongodb+srv://.");
  }

  const testUri = String(env.TEST_MONGODB_URI ?? "").trim();
  if (testUri && isSameDatabaseTarget(testUri, mongoUri)) {
    problems.push("TEST_MONGODB_URI must not point to the same database as MONGODB_URI.");
  }

  const portText = String(env.PORT ?? "").trim() || String(DEFAULT_PORT);
  const port = Number(portText);
  if (!/^\d+$/.test(portText) || port < 1 || port > 65535) {
    problems.push("PORT must be a whole number from 1 to 65535.");
  }

  const accessTokenSecret = String(env.ACCESS_TOKEN_SECRET ?? "").trim();
  if (accessTokenSecret.length < MIN_SECRET_LENGTH) {
    problems.push(`ACCESS_TOKEN_SECRET must be at least ${MIN_SECRET_LENGTH} characters long.`);
  }

  const appOrigins = String(env.APP_ORIGIN ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (appOrigins.length === 0) {
    problems.push("APP_ORIGIN is required (comma-separated list of allowed site origins).");
  } else if (!appOrigins.every(isOrigin)) {
    problems.push("APP_ORIGIN entries must be origins such as https://example.com, with no path.");
  }

  const nodeEnv = String(env.NODE_ENV ?? "").trim() || "development";

  if (problems.length > 0) {
    const error = new Error("Invalid server configuration.");
    error.problems = problems;
    throw error;
  }

  return {
    mongoUri,
    port,
    nodeEnv,
    isProduction: nodeEnv === "production",
    accessTokenSecret,
    appOrigins,
  };
}
