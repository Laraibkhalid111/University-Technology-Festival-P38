# The Fifth Dimension 2027 | Task 1 tracker

Record command, result, date and commit for each check. Never include credentials.

- [x] Phase 0: Requirements and architecture audit (2026-12-17, read-only, no code)
- [x] Project setup and database (Phase 1, 2026-12-17, uncommitted)
- [x] Authentication and access (Phase 2, 2026-12-17, uncommitted)
- [ ] Clock and event rules (clock, calendar and date lock done in Phase 3, 2026-12-17, uncommitted; event rules are Phase 4)
- [ ] Discovery and dashboards
- [ ] Eleven functional views
- [ ] Seed and production build
- [ ] Live verification
- [ ] Private submission

| Test | Status | Evidence or blocker |
|---|---|---|
| T01 | Partial | All 11 paths open directly with their exact heading; protected views redirect visitors to Sign In and deny other roles with a reason; menus match each role, including Sign Out (router.test.jsx). Page content and browser e2e (keyboard, mobile) come in Phase 5. |
| T02 | Pending | — |
| T03 | Pass (API) + Partial (UI) | auth.test.js: Register for A/B/C; missing fields, division D, blank and non-text values rejected; forged roles rejected and nothing created; duplicate email across roles and case/spaces → 409; 5 parallel registrations → exactly one account; Sign In for all 4 roles; wrong password and unknown email → same 401. UI: forms.test.jsx (labels, blank-field reasons, server reasons, role destinations). Browser e2e in Phase 5. |
| T04 | Pass (API) + Partial (UI) | access.test.js: profile shows own details; Save persists name and university (trimmed); changes to email, password, division, role or another account id → 400 with the record unchanged. Open events on the dashboard come in Phase 4. |
| T05 | Pending | — |
| T06 | Partial | Users (API): Create User for Organizer and Judge, other roles rejected, duplicates rejected; trimmed mixed-case name/email search combined with the role filter; literal punctuation. Judge sees identity on Home and gets 403 on privileged APIs. Account totals by role (including zero roles) pass in festival.test.js and show on the Admin Dashboard. Event totals by state come in Phase 4. |
| T07 | Partial | Anonymous → 401 and wrong role → 403 with a reason on every Phase 2 and Phase 3 endpoint (the 3 dashboards, festival setup, Save and Advance Clock); Sign Out revokes the session and a replayed copy of the cookie gets 401; expired, forged and unknown-session tokens rejected; cross-site writes blocked; restricted views close after Sign Out (router.test.jsx). Event ownership and draft privacy come in Phase 4. |
| T08 | Pass (Phase 3 scope) | clock.test.js: month, year and leap-day rollover (2027, 2028, 2000, 2100); impossible dates, seconds, 24:00, offsets and the 2008 Karachi DST gap rejected; minute precision; same result under 4 server time zones. festival.test.js: equal, earlier and malformed advances → 400 with the clock unchanged; 5 concurrent advances end at the latest; clock unchanged after a reconnect and after moving system time to 2001 and 2030; non-admin advance → 401/403 (access.test.js). Browser: the clock survived a real Express restart; a New York-zone browser showed the same PKT time; Home and all 3 dashboards show the stored clock. |
| T09 | Partial | festival.test.js: First Date edits allowed before the lock; an edit that would put an existing event's closing at or after the new first midnight → 409 (exact boundary tested on a raw events record); lockFestivalDates blocks First Date changes (409) and persists across a reconnect; title still saves; a failed transaction leaves the dates unlocked. Wiring the lock to the first Publish and the unpublish and restart cases come in Phase 4. |
| T10 | Pending | — |
| T11 | Pending | — |
| T12 | Pending | — |
| T13 | Pending | — |
| T14 | Pending | — |
| T15 | Pending | — |
| T16 | Pending | — |
| T17 | Pending | — |
| T18 | Pending | — |
| T19 | Pending | — |

## Phase 0: Requirements and architecture audit (2026-12-17)

- Read all project documents and the P38 PDF. The PDF matches REQUIREMENTS.md word for word on all 3 pages.
- Read Baby Bloom (commit 3381ee5) as a read-only reference outside the project. Nothing was copied from it.
- DESIGN.md does not exist, so the UI stays unstyled semantic HTML until the owner adds one.
- Open decisions: A1 password rule, A4 festival dates and release time, A5 hosting. Phase 1 used the temporary in-memory replica set for tests (A3).

## Phase 1: Project setup and database (2026-12-17)

Environment: Node v24.19.0, npm 11.17.0, Windows 11. Not committed yet.

Installed (both lockfiles generated):
- Backend: express 5.3, mongoose 9.13, dotenv 18.0, bcryptjs 3.0, jsonwebtoken 9.0, cookie-parser 1.4, luxon 3.7. Dev: vitest 5.1, supertest 7.3, mongodb-memory-server 12.0.
- Frontend: react 19.3, react-router-dom 7.18, axios 1.22, react-hook-form 7.93, zod 4.6, @hookform/resolvers 7.0. Dev: vite 8.4, @vitejs/plugin-react 6.3, vitest 5.1, jsdom 31.3, @testing-library/react 16.3.

Built:
- Backend: `app.js` builds the app without connecting. `connection.js` validates the environment, connects to MongoDB, refuses a server without transactions, builds indexes, and only then listens on PORT (default 3000). It also handles shutdown.
- JSON error handling (400 bad JSON, 413 too large, 404 unknown API route, 500 without internals). `GET /api/health` readiness check. Role folders are in place, empty.
- In production Express serves `Frontend/dist` with an SPA fallback after the API routes.
- Frontend: one Axios instance (same-origin `/api`), a Vite dev proxy, `router.jsx` with the 11 views as heading-only placeholders, a not-found page and the public menu.
- `.env.example` files with blank values.

| Check | Command | Result |
|---|---|---|
| Backend tests | `npm --prefix Backend test` | Pass: 3 files, 29 tests (config validation, health, JSON 404/400/413, SPA fallback, real transaction commit and rollback on an in-memory replica set) |
| Frontend tests | `npm --prefix Frontend test` | Pass: 2 files, 28 tests (11 routes and exact headings, Home/Events in every menu, not-found page, Axios settings) |
| Frontend build | `npm --prefix Frontend run build` | Pass (vite 8.4.4) |
| Clean installs | `npm --prefix Backend ci`, `npm --prefix Frontend ci` | Pass, 0 vulnerabilities; tests and build pass again afterwards |
| Startup without config | `node connection.js` with no `.env`; then with PORT=99999 | Refused with exit 1 and a clear reason |
| Startup on replica set | Real server against a temporary replica set | Connected, then listening; `/api/health` returned 200 ready with transactions |
| Startup on standalone MongoDB | Real server against a temporary standalone server | Refused with exit 1: replica set required |
| Dev proxy | Vite dev server forwarding to Express | `/api/health` returned 200 JSON through the proxy |
| Production serving | `NODE_ENV=production` server | `/events/A10` and `/admin/users` returned index.html; `/api/unknown` returned JSON 404 |
| Git hygiene | `git status --ignored`, secret pattern scan | node_modules and dist ignored, no `.env` present, no credentials in trackable files |

| Development database (A3) | `node connection.js` with the owner's MongoDB Atlas cluster set in ignored `Backend/.env`, then `GET /api/health` | 2026-12-17: connected, listening on 3000, 200 `{"status":"ready","database":"connected","transactions":true}` |

Remaining: nothing committed or pushed. Tests still use their own temporary database, never the Atlas one.

## Phase 2: Authentication, users and access control (2026-12-17)

Not committed yet. DESIGN.md still does not exist, so the new views are unstyled semantic HTML.

Owner decision (A1): passwords must be nonblank, with no minimum length. They are never trimmed.

Configuration: `ACCESS_TOKEN_SECRET` (random, 128 characters) and `APP_ORIGIN` (`http://localhost:5173,http://localhost:3000`) were blank, so they were set in the ignored `Backend/.env`. `MONGODB_URI` and the database name `fifth_dimension` were not changed. The server now refuses to start without both values.

Implemented:
- **Accounts:** a `User` model with four roles: Participant, Organizer, Judge and Administrator. University and Academic Division are required for participants only. Emails are trimmed, lowercased and unique across all roles (enforced by a unique index, so duplicates are caught even when requests race).
- **Passwords:** hashed with bcryptjs (12 rounds). bcrypt alone reads only the first 72 bytes, so each password is first reduced to a SHA-256 digest; every character counts and no maximum length is imposed. Hashes are never returned. Unknown emails take the same time and give the same reason as wrong passwords.
- **Sessions:** sign-in creates a server-side session record (8 hours) and sets a signed JWT in an HttpOnly, SameSite=Strict cookie (Secure in production). Every request checks the token, the session (not revoked, not expired) and the account, and reads the role from the database. Sign Out revokes the session, so a copied cookie stops working.
- **Cross-site protection:** writes need the `X-Requested-With` header, and any `Origin` must be in `APP_ORIGIN`.
- **Endpoints:** `POST /api/auth/register` (Participant only; any role field is rejected), `POST /api/auth/signin`, `POST /api/auth/signout`, `GET /api/auth/me`, `GET`/`PATCH /api/participant/profile` (name and university only), `GET /api/admin/users?q=&role=` (name or email, trimmed, case-insensitive, literal, combined with role) and `POST /api/admin/users` (Organizer or Judge only).
- **First administrator:** `npm --prefix Backend run create-admin` creates it from the private `SEED_ADMIN_*` values in `.env`. It refuses if an Administrator already exists. Not run yet: those values are blank.
- **Frontend:** `AuthContext` asks the server who is signed in on every load (so a refresh keeps the session) and forgets the account on any 401. `ProtectedRoute` redirects visitors to Sign In and shows "Access denied" with a reason to other roles. Role menus always start with Home and Events, and signed-in accounts get Sign Out. Views built: Sign In, Register, My Profile (Save) and Users (search, role filter, Create User). Home shows the signed-in identity, which is where a Judge sees theirs. Forms use React Hook Form and Zod, show server reasons, keep typed values and block double submits.

Files created:
- **Backend:** `models/admin/User.js`, `models/admin/Session.js`, `middleware/auth.js`, `utils/passwords.js`, `utils/tokens.js`, `utils/validation.js`, `controllers/public/authController.js`, `controllers/participant/profileController.js`, `controllers/admin/userController.js`, `routes/public/authRoutes.js`, `routes/participant/profileRoutes.js`, `routes/admin/userRoutes.js`, `scripts/createAdmin.js`, `tests/helpers/testConfig.js`, `tests/helpers/accounts.js`, `tests/integration/auth.test.js`, `tests/integration/access.test.js`.
- **Frontend:** `AuthContext.jsx`, `ProtectedRoute.jsx`, `FieldError.jsx`, `validation.js`, `ParticipantMenu.jsx`, `OrganizerMenu.jsx`, `AdminMenu.jsx`, `tests/forms.test.jsx`.

Files modified:
- **Backend:** `app.js`, `connection.js`, `utils/env.js`, `package.json` (added the `create-admin` script), `vitest.config.js`, `tests/helpers/testDatabase.js`, `tests/unit/env.test.js`, `tests/integration/app.test.js`, `tests/integration/database.test.js`.
- **Frontend:** `api.jsx`, `App.jsx`, `Navbar.jsx`, `router.jsx`, `Home.jsx`, `SignIn.jsx`, `Register.jsx`, `MyProfile.jsx`, `Users.jsx`, `vite.config.mjs`, `tests/router.test.jsx`.

| Check | Command | Result |
|---|---|---|
| Backend tests (Phase 1 + 2) | `npm --prefix Backend test` | Pass: 5 files, 128 tests, on a temporary in-memory replica set |
| Frontend tests | `npm --prefix Frontend test` | Pass: 3 files, 44 tests |
| Frontend build | `npm --prefix Frontend run build` | Pass. Vite warns that the bundle is 505 kB (over its 500 kB suggestion); to be split in Phase 5 |
| Both path spellings | Tests run from `c:\...` and `C:\...` working directories | Pass. Fixed a Windows issue where a lowercase drive letter made Vitest fail every suite |
| End to end (temporary database) | Real Express and Vite dev proxy, browser-style requests | Register 201; register with role 400; sign in 200 with cookie; refresh (`/auth/me`) 200; profile Save 200; email change 400; admin API 403; foreign origin 403; Sign Out 200; replayed old cookie 401 |
| Atlas, read-only | `node connection.js` with the real `.env` | Health 200 ready with transactions; anonymous `/auth/me` 401; write without the header 403. Only index definitions were created; no data was written |
| Secret scan | Trackable files | No `.env`, credentialed URIs, Atlas host or user name, or long hex secrets |

Fixes made during Phase 2:
- 4 frontend tests read the heading before navigation had finished. They now wait for the expected heading.
- Running Vitest from a lowercase `c:\` directory failed every suite. Both configs now pin `root` to the real path.

Remaining:
- No Administrator exists in Atlas yet. Fill `SEED_ADMIN_*` in `.env`, then run `create-admin`.
- Organizer and Judge accounts can be created from Users once an Administrator exists.
- Dashboard content, counts and event rules are Phase 3–4. Browser e2e is Phase 5.
- Open decisions: A4 (festival dates and release time) and A5 (hosting).

## Phase 2 design foundation (2026-12-17)

The owner approved simultaneous backend and UI work, and delegated the visual design ("choose the most premium fonts, theme, colours"). This overrides CLAUDE.md's "no styling decisions without DESIGN.md": the choices are now recorded in a new **DESIGN.md**, which the owner may edit. No backend code changed.

- **Direction:** Midnight & Aurora. Ink header band with a violet-to-teal hairline, warm off-white page, white cards, and a single violet accent (`#5B3DF5`). State badge colours (Open, Upcoming, Closed, Draft) are defined for later phases.
- **Fonts:** self-hosted from npm under the SIL Open Font License (`@fontsource/instrument-serif`, `@fontsource-variable/geist`, `@fontsource-variable/geist-mono`). There are no CDN requests, and fonts use swap loading.
- **Components** (`Frontend/src/styles.css`, plain CSS with no UI framework): skip link; header with a mobile Menu button (`aria-expanded`, closes after navigating); page header; cards; primary, secondary and quiet buttons (at least 44 px tall); fields with hint, error and invalid states and a 3 px focus ring; banners; definition list; scrollable table; badges; empty and loading states; reduced-motion support.
- **Applied to:** the header and menu, Sign In, Register, My Profile, Users, Home (hero plus account card) and the Access denied, loading and not-found states. The 7 placeholder views get the page header only. All P38 headings, labels and action names are unchanged.

Files created: `DESIGN.md`, `Frontend/src/styles.css`, `Frontend/src/PageHeader.jsx`, `Frontend/tests/design.test.js`.

Files modified:
- **App code:** `Frontend/src/main.jsx` (font and style imports), `App.jsx`, `Navbar.jsx`, `FieldError.jsx`, `SignIn.jsx`, `Register.jsx`, `MyProfile.jsx`, `Users.jsx`, `Home.jsx`, `ProtectedRoute.jsx`, `NotFound.jsx`, and the 6 other placeholder views.
- **Package files:** `Frontend/package.json` and its lockfile (3 font packages).
- **Tests:** `Frontend/tests/router.test.jsx` (skip link and mobile menu tests).

| Check | Command | Result |
|---|---|---|
| Frontend tests | `npm --prefix Frontend test` | Pass: 4 files, 74 tests (the earlier 44, 3 new layout tests, and 27 WCAG contrast checks read from `styles.css`) |
| Backend tests | `npm --prefix Backend test` | Pass: 5 files, 128 tests (regression run) |
| Build | `npm --prefix Frontend run build` | Pass. CSS 16 kB (3.9 kB gzip). Browsers fetch only the Latin font subsets they need (about 95 kB). The JS bundle is 509 kB; the size warning remains, to be split in Phase 5 |
| Visual and keyboard check | Real Express and Vite on a temporary replica set, driven in the installed Chrome (headless) at 1280×860 and 390×844 | All flows pass at both sizes: first Administrator via `create-admin`; Register with errors, then success; Sign In; My Profile Save; Users with Create User (Judge) and search; Judge identity on Home; Judge sees Access denied on `/admin/users`; after Sign Out, `/participant/profile` shows Sign In. Keyboard: the first Tab lands on the skip link, Enter moves focus to main, and the focused input shows a solid 3 px ring. No horizontal overflow at either size. Screenshots were kept in the scratchpad only, not in the repository |

Fixes during this step:
- The contrast test first failed to load, because Vite treats `new URL(..., import.meta.url)` as an asset import. It now builds the file path directly.
- The first screenshot run stalled because the servers' output pipes were never read. The rerun discarded that output and added timeouts, then passed.

Remaining: unchanged from Phase 2 above (Atlas Administrator via `create-admin`, decisions A4 and A5, nothing committed).

## Phase 3: Festival configuration, calendar and stored clock (2026-12-17)

Not committed. No dependencies added (luxon was already installed). DESIGN.md not modified.

Built (backend):
- `utils/clock.js`: strict Pakistan-time parsing with luxon in Asia/Karachi. Dates are YYYY-MM-DD; times are YYYY-MM-DDTHH:mm, with no seconds or offsets and no rolling over of impossible values. Times are stored as whole epoch minutes. Also derives the three consecutive days and the first-date midnight.
- `models/admin/Festival.js`: a single record (ID `festival`) holding the title, P38, first date, stored clock, permanent `datesLocked` and a write `revision`.
- `services/festivalWrites.js`: setup runs once. Save and Advance Clock run in transactions that increase the revision first. A First Date change is rejected if it would invalidate an existing event. `lockFestivalDates(session)` is ready for the first Publish in Phase 4. Snapshot reads keep the dashboard data consistent.
- Endpoints:
  - GET /api/home (public)
  - GET /api/participant/dashboard, GET /api/organizer/dashboard
  - GET /api/admin/dashboard (festival, lock and account totals by role)
  - PUT /api/admin/festival (setup), PATCH /api/admin/festival (Save), POST /api/admin/festival/advance-clock

All checks run in Express; nothing uses the server's or browser's real time.

Built (frontend):
- Home: festival title, date range, Profile ID P38, the stored Festival Clock and the three dated days, plus Browse Events, Register and Sign In.
- Admin Dashboard:
  - setup form (Festival Title, First Date, Initial Festival Clock, Save)
  - Festival card (P38, three days, date-lock status, Save; First Date read-only once locked)
  - Advance Clock card (Festival Clock field)
  - Accounts by role
- Participant and Organizer Dashboards show the stored clock and festival dates.
- Not-configured, loading and failure states throughout. Times are formatted in Asia/Karachi from the stored minute.
- New styles use existing DESIGN.md tokens only (clock panel, day list, stats).
- Fixed: the mobile menu now closes when a link to the page already open is followed. Found in the browser check; it has a regression test.

Not in Phase 3, because events do not exist yet: published totals and the next deadlines on Home, Open events, owned and festival-wide event counts. None are shown or faked.

| Check | Command | Result |
|---|---|---|
| Backend tests | `npm --prefix Backend test` | 248/248 passed (7 files; new: unit/clock.test.js and integration/festival.test.js; the access matrix grew by 6 endpoints) |
| Frontend tests | `npm --prefix Frontend test` | 96/96 passed (6 files; new: time.test.js and festival.test.jsx; menu regression test) |
| Production build | `npm --prefix Frontend run build` | Passed. CSS 18.0 kB and JS 523 kB; the chunk-size warning remains (planned split in Phase 5) |
| Browser e2e (temporary replica set, real Express and Vite, headless Chrome, 1280 px and 390 px) | scratchpad festival-check.mjs | Setup with errors then Save; equal advance rejected; later advance applied; real backend restart kept 2027-05-08 10:30; direct earlier advance → 400; totals correct; Home and both dashboards matched; New York-zone browser showed the PKT time; no horizontal overflow on any page |
| Atlas, read-only | Server on port 3955 with Backend/.env; GET and unauthenticated requests only | health ready; GET /api/home → `{"festival":null}` (live festival not configured or locked); admin dashboard and PUT without a session → 401; write without the header → 403 |
| Secret scan | grep for URIs with credentials and token secrets outside .env | No matches |

Isolated tests used the sample values 20–22 May 2027 and 1 May 2027 09:00 PKT only; they are not stored anywhere. Startup builds model indexes, so Mongoose may have created an empty `festivals` collection on Atlas. No festival record was written there.

Open items: A4 (live festival dates and release time) is still the owner's decision, and the first Atlas Administrator is still not created (`create-admin` with SEED_ADMIN_*).
