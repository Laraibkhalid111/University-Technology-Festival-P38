import { parseFestivalDate, parseFestivalDateTime } from "./clock.js";

// Server-side validation of festival inputs. Dates and times are Pakistan local values.

export function requiredFestivalDate(value, field, label, errors) {
  if (typeof value !== "string" || value.trim() === "") {
    errors.add(field, `${label} is required.`);
    return undefined;
  }
  if (!parseFestivalDate(value)) {
    errors.add(field, `${label} must be a real calendar date in the format YYYY-MM-DD.`);
    return undefined;
  }
  return value;
}

// Returns epoch minutes for a "YYYY-MM-DDTHH:mm" Pakistan time.
export function requiredFestivalDateTime(value, field, label, errors) {
  if (typeof value !== "string" || value.trim() === "") {
    errors.add(field, `${label} is required.`);
    return undefined;
  }
  const minute = parseFestivalDateTime(value);
  if (minute === null) {
    errors.add(
      field,
      `${label} must be a real Pakistan date and time to the minute, in the format YYYY-MM-DDTHH:mm.`
    );
    return undefined;
  }
  return minute;
}
