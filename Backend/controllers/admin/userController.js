import User, { ROLES, toPublicUser } from "../../models/admin/User.js";
import { HttpError } from "../../middleware/errors.js";
import { hashPassword } from "../../utils/passwords.js";
import {
  FieldErrors,
  escapeRegExp,
  isDuplicateKeyError,
  readBody,
  requiredChoice,
  requiredEmail,
  requiredPassword,
  requiredText,
} from "../../utils/validation.js";
import { DUPLICATE_EMAIL_MESSAGE } from "../public/authController.js";

// Administrators may create only these roles. Participants register themselves, and
// the first Administrator is provisioned privately.
export const CREATABLE_ROLES = ["Organizer", "Judge"];

// USERS: search by name or email (trimmed, case-insensitive, literal) and filter by role.
export const listUsersController = async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const role = typeof req.query.role === "string" ? req.query.role.trim() : "";

  if (role && !ROLES.includes(role)) {
    throw new HttpError(400, `Role must be one of: ${ROLES.join(", ")}.`);
  }

  const filter = {};
  if (role) filter.role = role;
  if (q) {
    const pattern = new RegExp(escapeRegExp(q), "i");
    filter.$or = [{ name: pattern }, { email: pattern }];
  }

  const users = await User.find(filter).sort({ name: 1, email: 1 });
  return res.status(200).json({ items: users.map(toPublicUser), total: users.length });
};

// CREATE USER: Organizer or Judge accounts only.
export const createUserController = async (req, res) => {
  const body = readBody(req.body, ["name", "email", "password", "role"]);
  const errors = new FieldErrors();
  const name = requiredText(body.name, "name", "Name", errors);
  const email = requiredEmail(body.email, errors);
  const password = requiredPassword(body.password, errors);
  const role = requiredChoice(body.role, "role", "Role", CREATABLE_ROLES, errors);
  errors.throwIfAny();

  try {
    const user = await User.create({ name, email, passwordHash: await hashPassword(password), role });
    return res.status(201).json({ message: `${role} account created.`, user: toPublicUser(user) });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new HttpError(409, DUPLICATE_EMAIL_MESSAGE, { email: DUPLICATE_EMAIL_MESSAGE });
    }
    throw error;
  }
};
