import User, { DIVISIONS, toPublicUser } from "../../models/admin/User.js";
import Session from "../../models/admin/Session.js";
import { resolveSession } from "../../middleware/auth.js";
import { HttpError } from "../../middleware/errors.js";
import { hashPassword, verifyAgainstDummy, verifyPassword } from "../../utils/passwords.js";
import {
  SESSION_COOKIE,
  SESSION_LIFETIME_SECONDS,
  clearSessionCookie,
  digestSessionId,
  newSessionId,
  sessionCookieOptions,
  signAccessToken,
} from "../../utils/tokens.js";
import {
  FieldErrors,
  isDuplicateKeyError,
  readBody,
  requiredChoice,
  requiredEmail,
  requiredPassword,
  requiredText,
} from "../../utils/validation.js";

export const DUPLICATE_EMAIL_MESSAGE = "An account with this email already exists.";

// REGISTER: public registration always creates a Participant. Any role field is rejected.
export const registerController = async (req, res) => {
  const body = readBody(req.body, ["name", "email", "password", "university", "division"]);
  const errors = new FieldErrors();
  const name = requiredText(body.name, "name", "Name", errors);
  const email = requiredEmail(body.email, errors);
  const password = requiredPassword(body.password, errors);
  const university = requiredText(body.university, "university", "University", errors);
  const division = requiredChoice(body.division, "division", "Academic Division", DIVISIONS, errors);
  errors.throwIfAny();

  try {
    const user = await User.create({
      name,
      email,
      passwordHash: await hashPassword(password),
      role: "Participant",
      university,
      division,
    });
    return res.status(201).json({ message: "Registration successful. You can now sign in.", user: toPublicUser(user) });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new HttpError(409, DUPLICATE_EMAIL_MESSAGE, { email: DUPLICATE_EMAIL_MESSAGE });
    }
    throw error;
  }
};

// SIGN IN: one form for every role. The role is read from the stored account.
export const signInController = async (req, res) => {
  const body = readBody(req.body, ["email", "password"]);
  const errors = new FieldErrors();
  const email = requiredEmail(body.email, errors);
  const password = requiredPassword(body.password, errors);
  errors.throwIfAny();

  const user = await User.findOne({ email }).select("+passwordHash");
  const valid = user ? await verifyPassword(password, user.passwordHash) : await verifyAgainstDummy(password);
  if (!valid) {
    throw new HttpError(401, "Incorrect email or password.");
  }

  // Signing in again ends any session this browser already had.
  const previous = await resolveSession(req);
  if (previous) {
    await Session.updateOne({ _id: previous.session._id }, { revokedAt: new Date() });
  }

  const sessionId = newSessionId();
  await Session.create({
    tokenDigest: digestSessionId(sessionId),
    userId: user._id,
    expiresAt: new Date(Date.now() + SESSION_LIFETIME_SECONDS * 1000),
  });

  const { accessTokenSecret, isProduction } = req.app.locals.config;
  const token = signAccessToken({ userId: user._id, sessionId }, accessTokenSecret);
  res.cookie(SESSION_COOKIE, token, sessionCookieOptions(isProduction));
  return res.status(200).json({ message: "Signed in.", user: toPublicUser(user) });
};

// SIGN OUT: revokes the session on the server, so the old cookie can never be reused.
export const signOutController = async (req, res) => {
  const resolved = await resolveSession(req);
  if (resolved) {
    await Session.updateOne({ _id: resolved.session._id }, { revokedAt: new Date() });
  }
  clearSessionCookie(res, req.app.locals.config.isProduction);
  return res.status(200).json({ message: "Signed out." });
};

// ME: identity of the signed-in account (used after refresh and for the Judge's identity).
export const meController = async (req, res) => {
  return res.status(200).json({ user: toPublicUser(req.user) });
};
