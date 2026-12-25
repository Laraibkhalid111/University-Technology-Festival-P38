# University Technology Festival | Task 1 tracker

Record command, result, date and commit for each check. Never include credentials.

- [x] Phase 0: Requirements and architecture audit (2026-12-17, read-only, no code)
- [x] Project setup and database (Phase 1, 2026-12-17)
- [x] Authentication and access (Phase 2, 2026-12-17)
- [x] Clock and event rules (Phases 3–4, 2026-12-17)
- [x] Discovery and dashboards (Phase 5, 2026-12-17, uncommitted)
- [x] Eleven functional views and redesign (Phase 6, 2026-12-17, uncommitted)
- [x] Seed and production build (local: seed CLI verified on a temporary database; build passes with no size warning)
- [ ] Live database seeded: blocked. The SEED_* values in `Backend/.env` are blank and the final dates are not confirmed (A4). Atlas is still empty (read-only `seed --check`).
- [ ] Live verification: needs the Render and Vercel deployment (DEPLOYMENT.md)
- [ ] Private submission

## Requirement-to-test traceability (Phase 7 final review, 2026-12-17)

**Suites:**
- **Backend:** `npm --prefix Backend test`, 383/383 passing in 10 files, on a temporary in-memory replica set.
- **Frontend:** `npm --prefix Frontend test`, 129/129 passing in 8 files.
- **Browser:** `final-check.mjs`. Real Express in production mode, serving the built app, on a temporary replica set seeded by `scripts/seed.js`. Headless Chrome at 1440, 834 and 390 px.

"Live" means the deployed site, which is not verified yet.

| Test | PDF page | Status | Evidence |
|---|---|---|---|
| T01 | 1,3 | Pass (local) | 11 paths open directly with their exact h1 (router.test.jsx). In the browser, all 11 views passed at 1440, 834 and 390 px: exact heading, no sideways scrolling, menu by keyboard and touch, skip link first in tab order. Every menu has Home and Events; role links and Sign Out work. Refreshing a deep link served the app (200); an unknown API route returned JSON 404. |
| T02 | 1,3 | Pass (local) | catalog.test.js: title, three dates, P38, clock, total 7, deadlines D1, A10, A2. Fewer than three (F1 only) and zero after the clock passes. Strictly after the clock (E1 excluded at exactly 09:00). Browser: Home shows the same, and deadline cards link to Event Details. Both entry paths, Home and Events, open details with organizer and state. |
| T03 | 1,3 | Pass | auth.test.js (A/B/C, missing or invalid data, forged roles, duplicates, parallel registration, all roles sign in, bad password). Browser: Register then Sign In as a participant. |
| T04 | 1,3 | Pass | Participant Dashboard shows personal details, the clock and only A10 and A2 (API and browser). Profile Save persists name and university only (access.test.js). |
| T05 | 1,2 | Pass (local fixture) | Organizer A has Draft 1, Upcoming 1, Open 2, Closed 1. B has Draft 1, Upcoming 2, Open 0, Closed 1 (API and browser). Create, Save, Publish and Unpublish are covered by events.test.js and the Phase 4 browser check. |
| T06 | 1,3 | Pass (local fixture) | Admin sees Draft 2, Upcoming 3, Open 2, Closed 2, Total 9 (API and browser). Exact role totals. Create User and the judge checks are as in Phase 2. |
| T07 | 1–3 | Pass | Every restricted endpoint: anonymous gets 401, wrong role gets 403. Other owners get 404. Public details hide drafts: `/api/events/A3` is 404 for visitors, the owner and the admin; the UI shows Event not found. Sign-out ends access; the redirect regression is covered. |
| T08 | 2 | Pass | Phase 3 clock tests; a browser in the New York time zone shows PKT. |
| T09 | 2 | Pass | Phase 3–4 lock tests. The seed's first publication locks the dates; `seed --check` reports "locked: yes". |
| T10–T13 | 2 | Pass | Phase 4 validation tests (events.test.js). The fixture is created through the same `readEventFields` and `createEvent` and `publishEvent` path. |
| T14 | 2 | Pass (local) | catalog.test.js: May 10 11:59 has B1 Open and A2 Upcoming; 12:00 has B1 Closed and A2 Open; 12:01 has D1 Open. After May 15, everything except F1 is Closed across catalog, details, Home, participant and admin dashboards. Browser: one advance to May 15 00:00, then after refresh Home, Events, F1 details and all dashboards agree. |
| T15–T16 | 2 | Pass | Phase 4 overlap, concurrency and rollback tests. |
| T17 | 1,3 | Pass (local) | Default order A10, A2, C1, B1, D1, E1, with F1 on page 2. Total 7 before pagination; page size 6. Every result field present. `"  LaB  "` with Workshop and Open gives A10 and A2. Searching code B1 matches nothing (titles only). `.*` and `(` are taken literally. Drafts are never listed. Invalid filters, sort, Draft state and page get 400 with a reason. UI: count, Clear Filters, filters kept on refresh, page reset on any change, empty state (catalog.test.jsx and browser). |
| T18 | 3 | Pass (local) | Fee descending: B1, F1, C1, D1. Closing ascending: C1, B1, D1. Closing descending as expected. A10 before A2 on ties in every sort. Count 0 shows the empty state. |
| T19 | 3 | Pending (human) | Local release gates done: clean tests, build, secret scan (no `.env` or credential URI in tracked files or history), production mode without `dist`, seed idempotency. Still needed: confirmed dates, Atlas seed, push, Render and Vercel deploy, live fresh-browser check, private submission (DEPLOYMENT.md). |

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

## Phase 4: Event management and P38 business logic (2026-12-17)

Not committed. No dependencies added. DESIGN.md not modified.

**Files**
- Backend, new:
  - models/organizer/Event.js
  - utils/state.js, utils/overlap.js, utils/eventInput.js
  - services/eventWrites.js
  - controllers/organizer/eventController.js, controllers/admin/eventController.js
  - routes/organizer/eventRoutes.js, routes/admin/eventRoutes.js
  - tests/unit/overlap.test.js, tests/integration/events.test.js
- Backend, changed:
  - app.js
  - controllers/admin/festivalController.js (event totals on the Admin Dashboard)
  - tests/integration/access.test.js and festival.test.js
- Backend, removed: controllers/organizer/dashboardController.js and routes/organizer/dashboardRoutes.js. Merged into eventController.js and eventRoutes.js, as ARCHITECTURE.md names them.
- Frontend, new:
  - EventForm.jsx, EventEditor.jsx, AdminEvents.jsx, EventTotals.jsx, StateBadge.jsx
  - tests/events.test.jsx
- Frontend, changed:
  - ManageEvents.jsx, OrganizerDashboard.jsx, AdminDashboard.jsx, Navbar.jsx
  - api.jsx, time.js, validation.js, styles.css
  - the router, forms and festival tests

**Business logic**
- **Event record:**
  - The code is unique, immutable and must match ^[A-Z0-9]+$. It is never trimmed or case-changed.
  - ownerId is immutable and always the signed-in organizer.
  - Title and Description are trimmed and must be nonblank. Format is Workshop or Competition.
  - Capacity is a whole number from 1 to 22 entries. The Entry Fee is whole rupees from PKR 0 to 7,000. Fractions, exponents and other text are rejected, never rounded.
  - Times are strict Pakistan YYYY-MM-DDTHH:mm, stored as epoch minutes. Every event, draft or not, must satisfy Opening < Closing < 00:00 on the first date.
  - State is never stored.
- **State:** derived from the stored clock only. Draft if unpublished; Upcoming before opening; Open from opening until just before closing; Closed from closing onward.
- **Ownership:** organizer routes load records by owner ID and code, so other organizers' events (drafts included) answer 404. Administrators have read-only GET /admin/events and /admin/events/:code; there is no administrator route that changes an event.
- **Lifecycle:**
  - Create makes a draft, and is rejected before the festival is configured.
  - Drafts can change any editable field, including rescheduling.
  - Publish and Unpublish are allowed only before opening.
  - Once a published event has opened, Save accepts only Title and Description.
  - A published event edited before opening is revalidated in full.
- **P38 constraint:**
  - Load the owner's other published workshops across the whole calendar, excluding the edited code, and add the candidate once.
  - Turn each window into an opening (+1) and a closing (-1). Sort by minute, with closings before openings at the same minute, and sweep; reject if more than 2 are open at once.
  - This allows windows that touch, catches future overlaps, and accepts a long window over two windows that never meet.
  - It runs on Publish, and on Save of a published Workshop when Format, Opening Time or Closing Time changes. Competitions and drafts take no place. The rejection names the instant and the codes involved.
- **Transactions:**
  - Every event write runs in withFestivalTransaction. Its first operation increases the festival revision, so festival and event writes are serialized, and MongoDB retries transient conflicts with fresh reads.
  - Every rejection throws, rolling back all changes.
  - The first successful Publish sets datesLocked in the same transaction. Unpublish never unlocks.
  - A First Date change that would invalidate any existing event, drafts included, is rejected.
- **Counts:** computed from records with the same state helper, in one snapshot read per response.

**Frontend**
- **Organizer Dashboard:** stored clock, festival dates, owned counts by state (Draft, Upcoming, Open, Closed, Total) and a Manage Events button.
- **Manage Events:**
  - Search by title or code, kept in the URL. Table of Code (link), Title, Format, State badge, Opening Time and Closing Time, which becomes stacked cards below 720 px.
  - Create Event form. Editor with Save, plus a Publication panel offering Publish or Unpublish only when allowed, with the reason otherwise.
  - Read-only fields after opening. Save sends only changed fields.
  - Server reasons are shown as returned. Loading, empty and error states throughout.
- **Admin Dashboard:** adds Events by state and a read-only Event inspection section (search, State filter, details panel), and reloads totals after Advance Clock.
- **Fixed in this phase:** after Sign Out on a restricted page, the next account to sign in was sent to the previous account's page. Sign Out now leaves the page before ending the session. There is a regression test; the server never served the other account's data (404).

**Checks (2026-12-17)**

| Check | Command | Result |
|---|---|---|
| Backend tests | `npm --prefix Backend test` | 361/361 passed (9 files). events.test.js 68 tests, passed on 3 extra repeated runs |
| Frontend tests | `npm --prefix Frontend test` | 108/108 passed (7 files) |
| Production build | `npm --prefix Frontend run build` | Passed. CSS 21.2 kB and JS 544 kB; the chunk-size warning remains (split planned for Phase 5) |
| Browser (temporary replica set, real Express and Vite, headless Chrome, 1280 px and 390 px, the second in a New York browser zone) | scratchpad events-check.mjs | See below. No horizontal overflow on any page |
| Atlas, read-only (running dev site) | GET and unauthenticated requests | health ready; GET /api/home → `{"festival":null}`; event and admin endpoints without a session → 401; write without the header → 403 |

Browser results:
- Create Event errors and success.
- W1 published.
- W3 rejected with "From 2027-05-12 11:59 PKT, W1, W2, W3 would all be open."
- Unpublishing W2 let W3 publish.
- Search "  rOBO " → 1 row.
- The other organizer got 404 on W1.
- After advancing to 11:30: admin totals Draft 2 / Upcoming 1 / Open 2 / Closed 0, and dates Locked.
- An open W1 showed read-only fields; a direct capacity change → 409; the title saved.

Test mistakes corrected while writing tests (the code was right):
- A one-minute overlap case where the windows did not actually overlap.
- A title assertion after an earlier rename.
- A clock exactly at a closing minute (correctly Closed).

Atlas safety:
- No test, event or lock was written to Atlas, and the live festival is still unconfigured.
- The running dev server builds model indexes on start, so the `events` collection now has its unique code index there.

**Left for Phase 5:**
- Public catalog: search, filters, sorting, pagination, Event Details.
- Home published total and the next three deadlines.
- Open events on the Participant Dashboard.
- Seed fixture and fixture-specific checks (T02, T05, T06, T14, T17, T18).
- Splitting the JS bundle.

Open items: A4 (live dates and release time), the first Atlas Administrator, and committing.

## Phases 5–8: Discovery, redesign, seed, review and deployment preparation (2026-12-17)

Not committed or pushed yet.

**Rename.** The application is now *University Technology Festival* (P38) across the browser title, wordmark, package names, `.env.example` files, README, DESIGN.md and document headings. The database name `fifth_dimension` and the repository are unchanged.

### Phase 5: public functionality

- **Backend:**
  - **`services/catalog.js`:** one snapshot read of the festival clock and all published events, so state, lists, details and counts always agree.
  - **Endpoints:**
    - `GET /api/events` accepts `q`, `format`, `state`, `sort` and `page` and returns `{items, total, page, pageSize: 6}`.
    - `GET /api/events/:code` returns published events only; anything else is 404 "Event X was not found.".
    - `GET /api/home` adds `publishedTotal` and up to 3 `deadlines`.
    - `GET /api/participant/dashboard` adds `user` and `openEvents`.
  - **Rules:**
    - Search is a trimmed, case-insensitive, literal title substring.
    - Format and State filters combine; the Draft state is rejected.
    - Default order is Open, Closed, Upcoming, then closing time, then code compared as text.
    - Fee and closing sorts in both directions replace the state grouping; ties go by code ascending.
    - Deadlines are events closing strictly after the clock, earliest first, ties by code.
  - **Public event view:** `toPublicEventView` drops `published` and the owner ID and adds the organizer's name.
- **Frontend:**
  - **Events:** the filter card, count, six cards per page with Previous and Next, Clear Filters and empty state. All options live in the URL, so refresh and Back keep them.
  - **Event Details:** every field, the organizer, the state, capacity with its unit, and a registration-window bar driven by the stored clock. A not-found state handles drafts and unknown codes.
  - **Home:** totals and linked deadlines.
  - **Participant Dashboard:** personal details, the clock, Open events and the My Profile link.

### Phase 6: redesign and final frontend

- **DESIGN.md is rewritten** at the owner's request with *Ink, Parchment & Ember*: black, beige and burnt orange, with two colours adjusted for AA contrast.
- **New CSS:**
  - ink page-heading bands drawn with `border-image`, so there is no sideways scrolling;
  - sticky header with an animated mobile menu;
  - split-panel Sign In and Register;
  - event cards, statistic tiles, skeletons, empty states and pill badges;
  - entrance, lift and drop animations, all removed under reduced motion.
- **New components:** `EventCard`, `EmptyState`, `AuthAside` and `format.js`; `PageHeader` gains a top slot; a footer was added.
- **Code splitting:** every view except Home loads on demand through `React.lazy` with Suspense. The largest chunk went from 544 kB to 390 kB (125 kB gzipped), the forms libraries are a separate 119 kB chunk, and Vite no longer warns.

### Phase 5–6 fixes found by tests and the browser

- **Sign-out redirect bug came back.** Lazy views made React Router keep the old restricted page during the navigation transition, so the earlier redirect bug returned. Fixed in `AuthContext` and `ProtectedRoute`: a deliberate Sign Out never records a return path. The existing regression test caught it.
- **Events search race.** Typing in Search and immediately changing a filter lost one of the two, because React Router's functional `setSearchParams` used stale parameters. Updates are now built from a ref holding the latest parameters, and a filter change applies pending search text at once. A regression test was added; the browser check confirmed the fix.
- **Visual fixes:**
  - a 1 px seam under the ink bands;
  - the mobile header wrapping;
  - tall Home figures on mobile;
  - truncated sort labels;
  - event tables scrolling sideways at tablet width (they now stack below 900 px).
- **Two mistakes in my own new tests:**
  - an expected deadline list after unpublishing D1 (correct: A10, A2, E1);
  - a leftover no-op line.

  The code was right in both cases.

### Database preparation

- **`seed/fixture.js`:** the RELEASE.md fixture written relative to the first date: 7 published events and 1 private draft per organizer. With 2027-05-20 it reproduces the table exactly (tested).
- **`scripts/seed.js`** (`npm --prefix Backend run seed`) has three modes:
  - `--check`: read-only report.
  - `--accounts`: creates missing dedicated accounts from `SEED_*` and never alters existing ones.
  - `--fixture --first-date YYYY-MM-DD --confirm-lock-dates`: only on an empty database. If the fixture is already complete it reports "Nothing was changed"; any other data is refused.

  Every event goes through the normal validation, create and publish services.
- **Verified on a temporary replica set:**
  - the fixture without confirmation is refused;
  - accounts are created, and a second run leaves them unchanged;
  - the fixture gives Draft 2, Upcoming 3, Open 2, Closed 2, a 9.5-day clock gap, locked dates and "Submission data: ready";
  - a second run changes nothing.
- **Atlas, read-only `--check`:** 0 accounts, festival not configured, 0 events. Nothing was written. Accounts and fixture are blocked: the SEED_* values are blank, and the dates must not be locked before the owner confirms them.

### Phase 8: deployment preparation

- **`connection.js`:**
  - Production no longer requires `Frontend/dist`. It serves the API only when the build is absent.
  - The server listens on `0.0.0.0:$PORT`.
  - Verified: health 200 with transactions, `/` returns 404, a foreign-origin write gets 403, and an allowed-origin sign-in reaches the 401 credential check.
- **`Frontend/vercel.json`:** Vite build to `dist`, a `/api/*` proxy to Render (placeholder URL to replace) and the SPA fallback. Axios stays on relative `/api`, and the cookie stays first-party.
- **`DEPLOYMENT.md`:** exact steps for GitHub, Atlas network access, Render, Vercel, APP_ORIGIN, the seed, fresh-browser verification and the private submission package.
- **Secret scan:** only the blank `.env.example` files are tracked. No credential URI or assigned secret in the working tree or anywhere in git history.

### Commands run (final)

| Check | Result |
|---|---|
| `npm --prefix Backend test` | Pass: 10 files, 383 tests |
| `npm --prefix Frontend test` | Pass: 8 files, 129 tests |
| `npm --prefix Frontend run build` | Pass, no chunk warning (largest JS 389.6 kB, CSS 36.6 kB) |
| Browser `final-check.mjs` (temporary DB, production server) | All 11 views at 1440, 834 and 390 px. Exact headings, no sideways scroll. The T02, T04, T05, T06, T14, T17 and T18 values in the traceability table. Reduced motion turns animations off. Console errors: only the intended 404 for draft A3. |
| Render compatibility check | See Phase 8 above |
| Atlas `seed --check` (read-only) | Empty database; nothing changed |

### Remaining (owner)

1. Confirm the final festival dates and release time (A4).
2. Fill the SEED_* values in `Backend/.env`, then follow DEPLOYMENT.md sections 2–8. Commit and push are not done, pending your request.

## Task 3 edge-case verification (2026-12-20, branch `task-3-release`, uncommitted)

New suite `Backend/tests/integration/edgeCases.test.js` (X01–X20) combines rules the phase suites test separately. It tests through real Express routes on the temporary in-memory replica set; no live database was touched. No application code changed: every probe passed as written.

| ID | PDF | Edge case |
|---|---|---|
| X01 | p1 | Promoted claim invoiced at promotion minute (exact midpoint → no discount); withdrawn entry keeps its original invoice |
| X02 | p1 | `allocation: null`, `{}`, missing or null venue cannot unschedule an event |
| X03 | p1 | Rejected move: only clashing event code and kind, no user, entry or venue IDs; no version bump, audit or notice; back-to-back succeeds and notifies |
| X04 | p1 | Day before or after the three festival days rejected; 17:30–18:00 on day 3 accepted |
| X05 | p1 | Competition 4 teams needs 20 seats (19 refused); canceled event's released venue can shrink |
| X06 | p1 | Raising an allocated event's capacity beyond venue seats refused |
| X07 | p2 | Cancellation lifts a time conflict, promotes the skipped claim elsewhere, admits no one to the canceled event; program shows Canceled with 0 places |
| X08 | p2 | Canceled after close: no attendance, schedule, edit, unpublish or payment; audit has before and after values |
| X09 | p2 | Cancel racing a paid voluntary withdrawal always ends at a 1001 (full) entitlement |
| X10 | p2 | Cancel racing a payment leaves no pending payment |
| X11 | p2 | Canceled competition leaves judge views; same judges reusable at the same time |
| X12 | p2 | Refund amounts 0, −1, 0.5, "10", null, missing → 400; no entitlement → 409; exact remainder then +1 refused |
| X13 | p2 | Malformed or too-long transaction ID → 400; same ID by another actor → TRANSACTION_ID_REUSED |
| X14 | p2 | Reference stays unique after its payment is voided by withdrawal; re-entry has its own empty statement |
| X15 | p3 | Report counts Confirmed, Withdrawn, Expired; invalid organizer → 400; history needs exactly one of entry or reference |
| X16 | p2 | Attendance: record before open 409, open twice 409, non-roster 404, bad decision or ID 400; final cannot be revised; workshops have no eligibility |
| X17 | p2 | No entry after close; opening fixes the submitted roster |
| X18 | p3 | Versions "0", "01", "-1", "abc", "1e2" → 400; unpublished competition → 404 and not listed |
| X19 | p3 | Full journey: drafts stay private, draft never replaces a submission; 73.37 total and 70.67, 50.33, 90.00 averages (half-up); only captain can appeal |
| X20 | p3 | Accepting certified 70 over a 70.33 average publishes v2; v1 preserved; judge records unchanged; second appeal refused |

### Commands run

| Check | Result |
|---|---|
| `npx vitest run` (Backend) | Pass: 19 files, 561 tests (541 before + 20 new) |
| `npx vitest run` (Frontend) | Pass: 10 files, 167 tests |
| `npm run build` (Frontend) | Pass |

Not run in this session: browser journeys (`tests/browser/*.mjs`) and live deployment checks.

## Final production-readiness verification (2026-12-20, branch `task-3-release`, uncommitted)

### Pagination fix (Events)

- **Bug:** "Page X of Y" and the "X / Y" status came from the address, which changes as soon as Next or Previous is clicked. The cards came from the previous response until the new one arrived.
- **Reproduced:**
  - In real Chrome, with the page-2 response held back for 1.5 s, the deployed build showed "Page 2 of 2" over page 1's six cards.
  - In Vitest, the new test failed before the fix.
- **Fix** (`Frontend/src/Events.jsx`):
  - The page number and the Previous/Next targets now use `data.page`, the page the cards on screen came from.
  - A response that arrives after its request was aborted is ignored.
- **After the fix:** with the same delay, the fixed build kept "Page 1 of 2" while loading and showed "Page 2 of 2" with page 2's card when it arrived.
- **Regression test:** added in `Frontend/tests/catalog.test.jsx`.
- **Not deployed.** Production still serves the old build.

### Live checks (read-only; no production data changed)

- **Frontend:** the live site serves the `origin/main` build (`d5cdc8d`; its frontend code is identical to `9919754`).
  - All 30 referenced assets match a local build of `origin/main`.
  - `index-Dj2redpG.js` and the Events chunk are byte-identical.
- **Backend:** health is ready, the database is connected and transactions are on.
  - Task 3 routes are live: `/api/results/ZZZ9?version=01` returns 400 "Invalid publication version.".
  - The exact backend commit cannot be read: there is no version endpoint, and Render was not accessed.
- **Accounts:** all 8 assessment accounts sign in through the production `/api` proxy: administrator, two organizers, two participants and Judge1–3.
  - Every role-specific GET returns 200.
  - A route belonging to another role returns 403.
  - After sign-out, `/auth/me` returns 401.
  - Sign-in writes only a Session record, which sign-out revokes.
- **Production data:** 0 venues, payments, entries, audit rows and appeals, and no judge assignments.
- **Catalog:** order, paging, filters, sorting, the hidden draft, Home deadlines and the submission fixture all match Task 1.

### Isolated staging runs (in-memory replica set and production build; no live database)

| Check | Result |
|---|---|
| `npx vitest run` (Backend) | Pass: 19 files, 561 tests |
| `npx vitest run` (Frontend) | Pass: 10 files, 168 tests (167 + pagination regression) |
| `npm run build` (Frontend) | Pass |
| Chrome `tests/browser/p38.mjs` (Day 2) | Pass |
| Chrome `tests/browser/scheduling.mjs` (B01) | Pass |
| Chrome `tests/browser/phaseTwo.mjs` (B02) | Pass |
| Chrome `tests/browser/phaseThree.mjs` (B03) | Pass |

For the browser runs, `playwright-core` was installed in a temporary folder outside the repository and given through `NODE_PATH`. The runs used `TEST_MONGODB_URI=""` and `MONGOMS_RUNTIME_DOWNLOAD=false`. No project dependency changed.

### Additional issue found (not changed)

`README.md` on `origin/main` contains plaintext passwords for every assessment account, and the GitHub repository is **public**. This conflicts with the PDF's "Keep passwords … out of GitHub" and its "private GitHub repository". The owner must decide on the remedy.

## UI restyle: Stripe style with Aceternity UI (2026-12-23, `main`, uncommitted)

The owner asked for a UI-only change in the style of Stripe, using components from Aceternity UI only. No logic, API calls, routes, validation or P38 wording changed.

The reference and the mapping are in `DESIGN-STRIPE.md`. `DESIGN.md` was not edited; the owner decides whether the new direction replaces it.

### Changes

- **Tokens:** Stripe-derived values in `Frontend/src/styles.css` `:root`, using the same token names. Inter replaces Bricolage and Outfit; Geist Mono is kept.
- **Stripe layer:** white blurred header, white heading bands, indigo buttons with 6px radii, Stripe shadows.
- **Aceternity components** (ported to JavaScript, flat `src`):
  - `AuroraBackground.jsx`: Home hero.
  - `HoverEffect.jsx`: Events and Home event grids.
  - `AceInput.jsx` and `AceLabel.jsx`: Sign In and Register.
  - Support code: `cn.js`, `tailwind.css` (no preflight) and `motionFeatures.js` (Motion loaded lazily).
- **New dependencies:** `tailwindcss`, `@tailwindcss/vite`, `motion`, `clsx`, `tailwind-merge`, `@radix-ui/react-label`, `@fontsource-variable/inter`.

### Checks run

| Check | Result |
|---|---|
| `npx vitest run` (Frontend) | Pass: 10 files, 168 tests; design-token AA contrast checks included |
| `npm run build` (Frontend) | Pass. Entry bundle 449 kB (146 kB gzip), against 393 kB (126 kB) before. Motion features are in a separate lazy chunk of 123 kB (43 kB gzip). |
| Headless Chrome screenshots of `vite preview` (no API running) | Home, Sign In and Events at 1440 px. Home, Register and Events in 360 px and 320 px iframes; no sideways scroll at 360 px. |

### Not run

- Backend tests: no backend change.
- Browser flows against a database.
- Live site: nothing deployed or pushed.

## UI restyle phase 2: all views, DESIGN.md, cleanup (2026-12-23, `main`, uncommitted)

The owner approved all three follow-ups. As in phase 1, no logic, API calls, routes, validation or P38 wording changed.

### Changes

- **`DESIGN.md`:** rewritten for the Stripe + Aceternity direction.
  - Token names are kept; values, typography, shapes, layouts, components and motion are updated.
  - Rule 5 now allows Aceternity UI components only.
  - `DESIGN-STRIPE.md` keeps the extraction evidence.
- **Aceternity Input and Label everywhere:**
  - 39 text-like inputs (text, email, password, search, number, date, datetime-local, time) and 63 labels across 21 views are converted.
  - The Schedule judge checkbox, selects and textareas stay native.
- **Aceternity Glowing Effect** (`GlowingEffect.jsx`, `CardGlow`) on six summary cards (`.card--glow`):
  - Festival summary, Accounts by role and Event totals.
  - Participant personal details.
  - The Event Details Description and Registration cards.
  - It is `aria-hidden`, ignores the pointer, and switches off under reduced motion.
- **Input alignment:** `.ace-input` gets a −2px margin so text inputs line up with selects and buttons.
- **Unused fonts removed:** `@fontsource-variable/bricolage-grotesque` and `@fontsource-variable/outfit` are uninstalled.
- **`Frontend/tests/setup.js`:** `configure({ asyncUtilTimeout: 3000 })`.
  - **Before the change:** one full run had 7 failures and another had 1. Each was a `findBy*` query timing out at 1 s while lazily loaded views transformed in the parallel run, and the failing files passed when run alone.
  - **After the change:** 6 of 6 full runs passed.

### Checks run

| Check | Result |
|---|---|
| `npx vitest run` (Frontend) | Pass: 10 files, 168 tests, in 6 consecutive full runs after the timeout change |
| `npm run build` (Frontend) | Pass, no chunk-size warning. Entry 457 kB (148 kB gzip). |
| Isolated preview (`Backend/scripts/phaseThreePreview.js`, in-memory replica set) with Chrome over DevTools | Signed in through the Sign In form as Administrator, Organizer and Participant.<br>Screenshots: Home, Event Details, Events at 320 px, Admin Dashboard, Users at 1440 and 320 px, Organizer and Participant dashboards.<br>No horizontal overflow on any page.<br>Pointer tests showed the Glowing Effect and the Input glow. |

The preview's throwaway credentials file (in gitignored `Backend/private/`) was deleted after the run.

### Not run

- Backend tests: no backend change.
- The `tests/browser/*.mjs` flows.
- Live site: nothing deployed or pushed.

## Release: Stripe-style UI to production (2026-12-23)

The owner authorized the push and deploy. The release is frontend only: no backend, database, migration or account changes.

- **Commits:**
  - `fc6469b` was made on `ui-stripe-aceternity`.
  - It was merged into `main` as `df927a4e2b0fc56542386b907853d13827b8514b`, with no rebase or force push.
  - `main` was pushed as `1a02d9c..df927a4`.
- **Deploy:** Vercel's GitHub integration deployed `main` automatically. The new build was live within about 30 s of the push.
- **Before the release:** the live site served `index-CjP75S6Z.js`, the previous `main` build, and `/api/health` returned 200.
- **After the release:**
  - The live `index.html` asset references are identical to the local production build (`index-BWLF519j.js`).
  - All 51 built assets return 200.
  - `/api/health` returns 200, and `/events`, `/sign-in` and `/admin` return 200.
- **Live screenshots** (public pages, no sign-in): Home and Events show the new design with production data.
- **Not done:**
  - Signed-in pages on the live site were not checked, because no assessment accounts were used.
  - No production data was changed.
- **Rollback:** redeploy the previous Vercel deployment (commit `1a02d9c`), or revert merge `df927a4` with `git revert -m 1` and push.

## Fonts and event cards (2026-12-23, `main`, uncommitted)

The owner asked for the best choice from the design canvas "Festival fonts, cards and motion".

- **Font:** Geist + Geist Mono replace Inter + Geist Mono. `@fontsource-variable/geist` was added and `@fontsource-variable/inter` removed.
- **Event card:** "Navy header" style. `.event-card__top` is a navy band, and the code is in `--accent-bright`, a pair already in the AA tests.
- **Animations:** five of the six on the canvas already ship. The count-up was left out: it briefly shows wrong totals, and rule 5 allows decorative components from Aceternity only.
- **Docs:** `DESIGN.md` and `DESIGN-STRIPE.md` are updated.

### Checks run

- `npx vitest run`: 10 files, 168 tests pass.
- `npm run build`: passes.
- **Isolated in-memory preview:** Events at 1440 px; Events and Home at 360 px through DevTools emulation. There is no horizontal overflow.
- **Not run:** nothing is pushed or deployed.

### Release (2026-12-23)

The owner authorized this release.

- **Commits:** `d70a98b` was merged into `main` as `ddd239a8387831d98530e5a02a1ef249215eea29` and pushed as `df927a4..ddd239a`. Vercel deployed it automatically.
- **Live checks:**
  - The live entry bundle `index-BglSe2GF.js` matches the local build, and the asset references are identical.
  - All 49 assets return 200, and `/api/health` returns 200.
  - A screenshot of the live Events page shows Geist and the navy card headers with production data.
- **Not checked:** signed-in pages. No production data was changed.
- **Rollback:** `git revert -m 1 ddd239a` and push, or redeploy the `df927a4` deployment in Vercel.

## UI polish, component by component (2026-12-25)

The owner asked for crisper fonts and a detailed pass over each component, one at a time. Each step follows DESIGN.md with no new tokens, kits or wording changes.

### Step 1: Crisp type and the site header

- **Fonts:**
  - The real Geist italic is now loaded (`main.jsx`), so the italic *Festival* in the wordmark and on Sign In is no longer a slant the browser fakes.
  - `body` gets `font-synthesis: none`, kerning, `optimizeLegibility` and optical sizing.
  - Headings use `text-wrap: balance` and paragraphs use `text-wrap: pretty`.
  - The clock time and the Home figures use tabular numerals.
- **Header:**
  - The wordmark's `P38` tag is centred with flexbox instead of a −3 px nudge.
  - Escape closes the open mobile menu and returns focus to the Menu button.
  - A new test covers this in `tests/router.test.jsx`.
- **Checks:**
  - `npm test`: 169 of 169 pass.
  - `npm run build`: passes. Only the 31 kB Latin italic file loads, and only when italic text is shown.
- **Not run:** no visual check in a browser. Nothing is committed, pushed or deployed.

### Step 2: Clean hero with flowing gradient lines

The owner asked for a hero like Aceternity's "Lines Gradient Shader". That block is paid: the registry returned 401 and its code is behind All-Access. The owner chose an original implementation instead.

- **New `LinesGradient.jsx`:**
  - A canvas ribbon of thin lines with an indigo, violet and pink gradient.
  - It is sized in device pixels for 4K and Retina screens, and it is decorative only: `aria-hidden` and it ignores the pointer.
  - It pauses while the tab is hidden or the hero is off-screen.
  - Under reduced motion it draws one still frame.
  - No code from the paid block is used.
- **Home:**
  - The Aurora is replaced by a clean white `.hero__stage`.
  - At 900 px and wider, a mask keeps the title side plain white.
  - Below 900 px, the ribbon sits in its own strip under the actions.
  - `AuroraBackground.jsx` is now unused but has not been deleted.
- **DESIGN exception:** DESIGN.md allows only Aceternity UI. This component is an owner-approved exception, and the DESIGN.md update is waiting for the owner's approval.
- **Tests:** the setup stubs canvas `getContext` for jsdom.
- **Checks:**
  - `npm test`: 169 of 169 pass.
  - `npm run build`: passes.
  - Headless Chrome screenshots of the local production build were taken at 1440 and 540 px. The backend was not running, so the festival clock and figures did not appear. The 390 px capture is unreliable, because headless Chrome won't lay out narrower than about 500 px.
- **Not run:** nothing is committed, pushed or deployed.

### Step 3: DESIGN.md update, buttons and fields

- **DESIGN.md** (updated at the owner's request):
  - The Lines Gradient is recorded as the one approved non-Aceternity component.
  - The Home hero description, the components table, the motion table and the reduced-motion list are updated.
  - The Aurora is marked as unused.
- **Buttons:**
  - The label is now body size (`--text-md`), as DESIGN.md specifies.
  - Filled buttons get a quiet resting shadow with an inner highlight, and outlined buttons a hairline shadow.
  - Taps respond instantly (`touch-action: manipulation`, no grey tap flash).
  - The focus ring sits 3 px out.
  - Disabled buttons no longer change colour, cast a shadow, shrink or move their arrow on hover or press.
- **Fields:**
  - Labels are weight 500, and placeholders use the muted colour.
  - An invalid field that has focus keeps a danger-coloured ring.
  - Each error starts with a round "!" mark, so colour is not the only signal. Screen readers don't read the mark, because they already hear "Error:".
  - Disabled controls, including whole disabled fieldsets, look clearly unavailable.
  - Browser autofill keeps the field white.
  - Checkboxes are indigo, and each label row is a 44 px touch target.
- **Header fix:** below 1200 px the wordmark wraps onto two lines, so the Menu button stays beside it at 320 and 390 px instead of dropping onto its own row.
- **Checks:**
  - `npm test`: 169 of 169 pass.
  - `npm run build`: passes, and the built CSS keeps the new rules.
  - Headless Chrome screenshots were taken through the DevTools protocol, with mobile emulation and reduced motion. They show the empty-submit error states on Sign In at 1280 and 320 px, and on Register at 390 px.
- **Not run:** nothing is committed, pushed or deployed.

### Step 4: Event card

- **Band:**
  - A faint indigo glow sits in the far corner of the navy band, away from the code text, echoing the clock panel.
  - The band is at least 48 px tall.
  - The code is slightly larger and more widely spaced.
- **Title:**
  - It is now `--text-xl` at weight 500 with tighter tracking, down from 1.75rem at weight 400.
  - It turns indigo on hover or focus to show it is the link.
- **Details:**
  - Values are weight 500 instead of 600.
  - The monospace fee and closing time are 0.92rem at weight 500.
  - The closing-time row leaves room for the hover arrow, so they never overlap.
- **Press:** a pressed card settles to a 1 px lift.
- **Skeleton:** loading cards show a pale band where the real card's navy band will be.
- **Checks:**
  - `npm test`: 169 of 169 pass.
  - `npm run build`: passes.
  - The isolated in-memory preview (`Backend/private/p38-preview.mjs`, with local throwaway accounts and no live database) was checked with Chrome over DevTools. Screenshots show Events at 1280 px before and after, a hovered card, the Closed filter, and the cards at 390 px in mobile emulation.
- **Not run:** the Upcoming badge was not captured in a screenshot, and the Draft badge only appears on organizer pages. Nothing is committed, pushed or deployed.

### Step 5: Whole-site redesign (2026-12-25)

- **Unchanged:** the hero ribbon (`LinesGradient.jsx`), the backend, and every P38 heading, field label and action name.
- **Landing page:** festival figures, deadlines, a bento grid, a five-step timeline, questions, a closing invitation and a large footer. The text states only documented rules.
- **Aceternity ports:** Bento Grid, Timeline and Moving Border, in JavaScript.
- **Icons:** `@tabler/icons-react` 3.56.0 (MIT, pinned). Icons sit beside words and never replace them.
- **Every page:** icon in the heading band, one shared footer, and the participant menu on one row from 1200 px.
- **Signed-in pages:** quick links on two dashboards, a clock dial drawn from the stored time, program agenda rows, compact notices, filter buttons in line with their fields, and restyled fieldsets.
- **Fixed on the way:** uneven grids in the financial report and My Competition Result, and "1 attendees remaining".
- **Motion:** scroll reveals, timeline progress and moving border. All of them hold still under reduced motion.
- **Checks:**
  - `npx vitest run`: 169 of 169 pass. `npm run build`: passes. `npm audit --omit=dev`: 0 vulnerabilities.
  - Chrome tour of the isolated in-memory previews: public, participant, organizer, administrator and judge pages, at 1280 or 1440 px, with many also at 320 or 390 px. No sideways scrolling and no console errors.
  - On the isolated Phase 3 preview, three evaluations, publication and an appeal were submitted through the API, and the resulting pages were captured.
- **Not run:** backend tests (no backend change), browsers other than Chrome, and the live site. The administrator's ruling was not submitted. Nothing in this step is committed, pushed or deployed.
- **Open:** DESIGN.md does not describe this redesign yet (icons, new components, 6/8/14 px radii). It is waiting for the owner's approval.

### Step 6: Signature redesign after owner feedback (2026-12-25)

- **Why:** the owner found Step 5 not premium enough and asked again for new fonts.
- **Fonts:** Geist and Geist Mono are replaced by Mona Sans 5.3.1 (OFL-1.1, pinned), using its width axis for wide, heavy headings. No monospaced text or slashed zeros remain.
- **Look** (`Frontend/src/signature.css`, loaded last, plus new token values in `styles.css`): near-black and white with indigo accents, solid lilac, pink and peach panels, pill buttons, borderless cards, a 1360 px layout and much larger headings.
- **Heading bands:** every inner page has a near-black band with the festival ribbon. Event Details leads with the event's name; "Event Details" stays as the visible h1.
- **Landing page:** taller hero, a pinned statement that lights up word by word on scroll, and a full-width closing section that runs into the footer.
- **Unchanged:** the `LinesGradient.jsx` animation, the backend, and all P38 wording.
- **Checks:** results are from isolated in-memory previews in Chrome: public, participant, organizer and administrator pages, on desktop with many also at 320 or 390 px. No sideways scrolling and no console errors. `npx vitest run`: 169 of 169 pass. `npm run build`: passes.
- **Not run:** judge, published-ranking and appeal pages were not re-captured in this new look. Backend tests (no backend change), other browsers and the live site were not run. Nothing is committed, pushed or deployed.
- **Open:** DESIGN.md still describes the earlier look and is waiting for the owner's approval.

### Step 7: Reference-led redesign after owner feedback (2026-12-25)

- **Why:** the owner rejected Step 6 and asked to ignore DESIGN.md and follow ahsankhalid.dev, Stripe and Linear. Those pages were captured in Chrome and studied first. No code or assets were copied from them.
- **Look** (`Frontend/src/studio.css`, replacing `signature.css`, plus token values in `styles.css`): light two-tone headings, small monospace labels, pale and navy sections, hairline frames and glowing line-art fields.
- **Fonts:** Inter Tight 5.3.1 and Geist Mono 5.3.1 (both OFL-1.1, pinned, self-hosted) replace Mona Sans.
- **Landing page:** auto-playing four-scene showcase with a pause button, four animated product cards, a five-step board, expanding photographs, questions and a photographic close. Drawings with invented names or amounts are labelled as examples.
- **Every page:** logo mark and favicon, header that turns navy over dark sections, event artwork drawn from the event code, new heading area, stats, quick links, clock, sign-in panel and footer.
- **Media:** six Unsplash photographs, listed in `Frontend/src/media/README.md`.
- **Removed:** `BentoGrid.jsx`, `Timeline.jsx`, `MovingBorder.jsx` and `signature.css` from the uncommitted Steps 5 and 6.
- **Unchanged:** `LinesGradient.jsx`, DESIGN.md, the backend and the P38 wording.
- **Checks:** `npx vitest run`: 169 of 169 pass. `npm run build`: passes. `npm audit`: 0 vulnerabilities. Chrome tour of isolated in-memory previews for visitor, participant, organizer, administrator and judge pages at 1440 px, many also at 320, 390 or 768 px: no sideways scrolling and no console errors. Three evaluations, a publication and an appeal were submitted through the API and the resulting pages captured. The last footer line-width change came after the tour.
- **Not run:** backend tests (no backend change), browsers other than Chrome, the live site, and the administrator's ruling. Nothing is committed, pushed or deployed.
