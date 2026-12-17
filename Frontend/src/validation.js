import { z } from 'zod'

// Browser-side checks that mirror the server's rules, for faster feedback only.
// The server validates every request again and is the authority.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const requiredText = (label) => z.string().trim().min(1, `${label} is required.`)

export const email = requiredText('Email').refine((value) => EMAIL_PATTERN.test(value), {
  message: 'Email must be a valid email address.',
})

// Passwords must be nonblank and are sent exactly as typed (never trimmed).
export const password = z.string().refine((value) => value.trim() !== '', { message: 'Password is required.' })

export const choice = (label, options) =>
  z.string().refine((value) => options.includes(value), { message: `${label} is required.` })

// Copies the server's field-by-field reasons onto the form.
export function showServerFieldErrors(fieldErrors, setError, fields) {
  for (const [field, message] of Object.entries(fieldErrors)) {
    if (fields.includes(field)) {
      setError(field, { type: 'server', message })
    }
  }
}

// Calendar checks use fixed UTC arithmetic only (never the browser's clock or zone).
function isRealDate(text) {
  const [year, month, day] = text.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

// "YYYY-MM-DD", a real calendar date.
export const festivalDate = (label) =>
  z.string().min(1, `${label} is required.`).refine(
    (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && isRealDate(value),
    { message: `${label} must be a real calendar date.` },
  )

// "YYYY-MM-DDTHH:mm" Pakistan time, one-minute precision (no seconds).
export const festivalDateTime = (label) =>
  z.string().min(1, `${label} is required.`).refine(
    (value) => {
      const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(value)
      return Boolean(match) && isRealDate(match[1]) && Number(match[2]) < 24 && Number(match[3]) < 60
    },
    { message: `${label} must be a date and time to the minute.` },
  )

// A whole number typed into a field, within an inclusive range. Sent to the server as a number.
export const wholeNumber = (label, min, max, unit) =>
  z.string().trim().min(1, `${label} is required.`)
    .refine((value) => /^-?\d+$/.test(value), { message: `${label} must be a whole number.` })
    .refine((value) => !/^-?\d+$/.test(value) || (Number(value) >= min && Number(value) <= max), {
      message: `${label} must be from ${min} to ${max} ${unit}.`,
    })
