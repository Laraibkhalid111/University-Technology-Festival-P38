import { CAPACITY_RANGE, CODE_PATTERN, EVENT_FORMATS, FEE_RANGE } from "../models/organizer/Event.js";
import { requiredFestivalDateTime } from "./festivalInput.js";
import { requiredChoice, requiredText } from "./validation.js";

// Server-side validation of event fields. Each reader adds a reason to `errors` and
// returns the clean value, or undefined.

export const EVENT_FIELDS = ["code", "title", "description", "format", "capacity", "fee", "openingTime", "closingTime"];
export const EDITABLE_FIELDS = EVENT_FIELDS.filter((field) => field !== "code");
// The only fields a published event may change once it has opened.
export const ALWAYS_EDITABLE = ["title", "description"];

export const LABELS = {
  code: "Code",
  title: "Title",
  description: "Description",
  format: "Format",
  capacity: "Capacity",
  fee: "Entry Fee",
  openingTime: "Opening Time",
  closingTime: "Closing Time",
};

// Codes are taken exactly as sent: no trimming or case change.
export function requiredCode(value, errors) {
  if (typeof value !== "string" || value === "") {
    errors.add("code", "Code is required.");
    return undefined;
  }
  if (!CODE_PATTERN.test(value)) {
    errors.add("code", "Code may contain only uppercase English letters (A–Z) and digits (0–9).");
    return undefined;
  }
  return value;
}

// A whole number sent as a JSON number or as digits. Fractions, exponents, blanks and
// any other text are rejected rather than rounded.
function requiredWholeNumber(value, field, { min, max }, unit, errors) {
  const label = LABELS[field];
  let number;
  if (typeof value === "number") {
    number = value;
  } else if (typeof value === "string" && /^\s*-?\d+\s*$/.test(value)) {
    number = Number(value);
  } else if (value === undefined || value === null || (typeof value === "string" && value.trim() === "")) {
    errors.add(field, `${label} is required.`);
    return undefined;
  } else {
    errors.add(field, `${label} must be a whole number.`);
    return undefined;
  }
  if (!Number.isInteger(number)) {
    errors.add(field, `${label} must be a whole number.`);
    return undefined;
  }
  if (number < min || number > max) {
    errors.add(field, `${label} must be from ${min} to ${max} ${unit}.`);
    return undefined;
  }
  return number;
}

// Reads the given fields from the body. Returns model values (times become minutes).
export function readEventFields(body, fields, errors) {
  const values = {};
  for (const field of fields) {
    const value = body[field];
    switch (field) {
      case "code":
        values.code = requiredCode(value, errors);
        break;
      case "title":
      case "description":
        values[field] = requiredText(value, field, LABELS[field], errors);
        break;
      case "format":
        values.format = requiredChoice(value, "format", "Format", EVENT_FORMATS, errors);
        break;
      case "capacity":
        values.capacity = requiredWholeNumber(value, "capacity", CAPACITY_RANGE, "entries", errors);
        break;
      case "fee":
        values.fee = requiredWholeNumber(value, "fee", FEE_RANGE, "PKR", errors);
        break;
      case "openingTime":
        values.openingMinute = requiredFestivalDateTime(value, "openingTime", "Opening Time", errors);
        break;
      case "closingTime":
        values.closingMinute = requiredFestivalDateTime(value, "closingTime", "Closing Time", errors);
        break;
      default:
        throw new Error(`Unknown event field ${field}`);
    }
  }
  return values;
}
