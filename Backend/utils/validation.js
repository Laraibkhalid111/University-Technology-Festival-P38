import { HttpError } from "../middleware/errors.js";

// Server-side validation. Every rule here is authoritative; the browser only mirrors it.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Rejects the request if the body is not a JSON object or contains fields that this
// action does not accept (for example a role on public registration).
export function readBody(body, allowedFields) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "The request body must be a JSON object.");
  }
  const unexpected = Object.keys(body).filter((key) => !allowedFields.includes(key));
  if (unexpected.length > 0) {
    throw new HttpError(
      400,
      `These fields cannot be set here: ${unexpected.join(", ")}.`,
      Object.fromEntries(unexpected.map((key) => [key, "This field cannot be changed here."]))
    );
  }
  return body;
}

// Collects field errors so the reply can list every problem at once.
export class FieldErrors {
  constructor() {
    this.errors = {};
  }

  add(field, message) {
    this.errors[field] ??= message;
  }

  throwIfAny(message = "Please correct the highlighted fields.") {
    if (Object.keys(this.errors).length > 0) {
      throw new HttpError(400, message, this.errors);
    }
  }
}

export function requiredText(value, field, label, errors) {
  if (typeof value !== "string" || value.trim() === "") {
    errors.add(field, `${label} is required.`);
    return undefined;
  }
  return value.trim();
}

export function requiredEmail(value, errors) {
  const email = requiredText(value, "email", "Email", errors);
  if (email === undefined) return undefined;
  const normalized = email.toLowerCase();
  if (!EMAIL_PATTERN.test(normalized)) {
    errors.add("email", "Email must be a valid email address.");
    return undefined;
  }
  return normalized;
}

// Passwords must be nonblank. They are never trimmed or otherwise altered.
export function requiredPassword(value, errors) {
  if (typeof value !== "string" || value.trim() === "") {
    errors.add("password", "Password is required.");
    return undefined;
  }
  return value;
}

export function requiredChoice(value, field, label, choices, errors) {
  if (typeof value !== "string" || value.trim() === "") {
    errors.add(field, `${label} is required.`);
    return undefined;
  }
  if (!choices.includes(value)) {
    errors.add(field, `${label} must be one of: ${choices.join(", ")}.`);
    return undefined;
  }
  return value;
}

// Search text is matched literally: characters such as . or * have no special meaning.
export function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function isDuplicateKeyError(error) {
  return error?.code === 11000;
}
