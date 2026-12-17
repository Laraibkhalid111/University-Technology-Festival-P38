import crypto from "node:crypto";
import bcrypt from "bcryptjs";

// bcrypt reads only the first 72 bytes of its input and silently ignores the rest.
// To avoid that without imposing a maximum length, each password is first reduced to a
// fixed 44-character SHA-256 digest (base64), and that digest is hashed with bcrypt.
// Every character of the password therefore affects the stored hash.
const ROUNDS = process.env.NODE_ENV === "test" ? 4 : 12;

function digest(password) {
  return crypto.createHash("sha256").update(password, "utf8").digest("base64");
}

export async function hashPassword(password) {
  return await bcrypt.hash(digest(password), ROUNDS);
}

export async function verifyPassword(password, passwordHash) {
  return await bcrypt.compare(digest(password), passwordHash);
}

// Used when an email is unknown, so failed sign-ins take about as long either way.
let dummyHash = null;
export async function verifyAgainstDummy(password) {
  dummyHash ??= await bcrypt.hash(digest("dummy-password"), ROUNDS);
  await bcrypt.compare(digest(password), dummyHash);
  return false;
}
