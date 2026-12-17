import axios from 'axios'

// One configured Axios instance for every request. Calls are same-origin /api by default
// (Vite proxy in development, Express in production). The HttpOnly session cookie travels
// with credentials; the browser code never sees or stores it. The custom header lets the
// server reject cross-site writes.
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: true,
  timeout: 15000,
  headers: { 'X-Requested-With': 'XMLHttpRequest' },
})

// Turns a failed request into the reason the server gave, or a plain fallback.
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  return error?.response?.data?.message || fallback
}

// Field-by-field reasons from the server, for example { email: 'Email is required.' }.
export function getFieldErrors(error) {
  return error?.response?.data?.fieldErrors || {}
}

// HEALTH

export async function getHealth() {
  return await api.get('/health')
}

// AUTHENTICATION

export async function getMe() {
  return await api.get('/auth/me')
}

export async function submitSignIn(data) {
  return await api.post('/auth/signin', data)
}

export async function submitSignOut() {
  return await api.post('/auth/signout')
}

export async function submitRegister(data) {
  return await api.post('/auth/register', data)
}

// PARTICIPANT - MY PROFILE

export async function getProfile() {
  return await api.get('/participant/profile')
}

export async function submitProfile(data) {
  return await api.patch('/participant/profile', data)
}

// ADMIN - USERS

export async function getUsers({ q, role }, signal) {
  return await api.get('/admin/users', { params: { q: q || undefined, role: role || undefined }, signal })
}

export async function submitCreateUser(data) {
  return await api.post('/admin/users', data)
}

// FESTIVAL AND DASHBOARDS

export async function getHome() {
  return await api.get('/home')
}

export async function getParticipantDashboard() {
  return await api.get('/participant/dashboard')
}

export async function getOrganizerDashboard() {
  return await api.get('/organizer/dashboard')
}

export async function getAdminDashboard() {
  return await api.get('/admin/dashboard')
}

// First-time setup: { title, firstDate, initialClock } in Pakistan time.
export async function submitFestivalSetup(data) {
  return await api.put('/admin/festival', data)
}

// Save: { title } and, while the dates are unlocked, { firstDate }.
export async function submitFestivalUpdate(data) {
  return await api.patch('/admin/festival', data)
}

// Advance Clock: { clock } strictly later than the stored clock.
export async function submitAdvanceClock(data) {
  return await api.post('/admin/festival/advance-clock', data)
}
