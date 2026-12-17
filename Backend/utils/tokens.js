import crypto from "node:crypto";
import jwt from "jsonwebtoken";

export const SESSION_COOKIE = "fd_session";
export const SESSION_LIFETIME_SECONDS = 8 * 60 * 60;

export function newSessionId() {
  return crypto.randomBytes(32).toString("hex");
}

export function digestSessionId(sessionId) {
  return crypto.createHash("sha256").update(sessionId).digest("hex");
}

// The JWT names the user (subject) and the server-side session (sid). The role is
// deliberately not trusted from the token: it is read from the database on every request.
export function signAccessToken({ userId, sessionId }, secret) {
  return jwt.sign({ sid: sessionId }, secret, {
    algorithm: "HS256",
    subject: String(userId),
    expiresIn: SESSION_LIFETIME_SECONDS,
  });
}

export function verifyAccessToken(token, secret) {
  return jwt.verify(token, secret, { algorithms: ["HS256"] });
}

export function sessionCookieOptions(isProduction) {
  return {
    httpOnly: true,
    sameSite: "strict",
    secure: isProduction,
    path: "/",
    maxAge: SESSION_LIFETIME_SECONDS * 1000,
  };
}

export function clearSessionCookie(res, isProduction) {
  const { maxAge, ...options } = sessionCookieOptions(isProduction);
  res.clearCookie(SESSION_COOKIE, options);
}
