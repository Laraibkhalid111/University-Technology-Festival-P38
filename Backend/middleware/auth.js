import mongoose from "mongoose";

import User from "../models/admin/User.js";
import Session from "../models/admin/Session.js";
import {
  SESSION_COOKIE,
  clearSessionCookie,
  digestSessionId,
  verifyAccessToken,
} from "../utils/tokens.js";
import { HttpError } from "./errors.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Cross-site request protection for every state-changing request:
// 1. The X-Requested-With header must be present. Browsers cannot add it to a
//    cross-site request without a CORS preflight, which this API never approves.
// 2. If the browser sends an Origin, it must be one of APP_ORIGIN.
export const requireTrustedOrigin = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }
  const { appOrigins } = req.app.locals.config;
  const origin = req.get("Origin");
  if (req.get("X-Requested-With") !== "XMLHttpRequest" || (origin && !appOrigins.includes(origin))) {
    return next(new HttpError(403, "This request was blocked because it did not come from this site."));
  }
  return next();
};

// Resolves the signed-in user from the session cookie, or null.
// The session must exist, be unrevoked and unexpired, and its user must still exist.
export async function resolveSession(req) {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token) return null;

  let payload;
  try {
    payload = verifyAccessToken(token, req.app.locals.config.accessTokenSecret);
  } catch {
    return null;
  }
  if (typeof payload.sid !== "string" || !mongoose.isValidObjectId(payload.sub)) {
    return null;
  }

  const session = await Session.findOne({
    tokenDigest: digestSessionId(payload.sid),
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (!session || String(session.userId) !== payload.sub) {
    return null;
  }

  const user = await User.findById(session.userId);
  if (!user) return null;

  return { user, session };
}

export const authenticate = async (req, res, next) => {
  const resolved = await resolveSession(req);
  if (!resolved) {
    if (req.cookies?.[SESSION_COOKIE]) {
      clearSessionCookie(res, req.app.locals.config.isProduction);
    }
    return next(new HttpError(401, "Please sign in to continue."));
  }
  req.user = resolved.user;
  req.session = resolved.session;
  return next();
};

// Roles come from the database record loaded by authenticate, never from the client.
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(
        new HttpError(403, `Access denied. This action is only available to: ${roles.join(", ")}.`)
      );
    }
    return next();
  };
};
