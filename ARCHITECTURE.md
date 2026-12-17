# Project structure

Follow the uploaded Baby Bloom convention. Filenames below are proposed for P38. Keep two npm projects and one copy of each shared model.

```text
Backend/
  connection.js
  app.js
  package.json
  .env.example
  controllers/
    admin/        festivalController.js  userController.js
    organizer/    eventController.js
    participant/  profileController.js
    public/       authController.js  catalogController.js
  routes/
    admin/        festivalRoutes.js  userRoutes.js
    organizer/    eventRoutes.js
    participant/  profileRoutes.js
    public/       authRoutes.js  catalogRoutes.js
  models/
    admin/        User.js  Festival.js  Session.js
    organizer/    Event.js
  middleware/     auth.js  errors.js
  utils/          tokens.js  clock.js  state.js  overlap.js  sorting.js  validation.js
  services/       festivalWrites.js  catalog.js
  scripts/        seed.js
  tests/
Frontend/
  index.html
  vite.config.mjs
  package.json
  src/
    main.jsx  App.jsx  router.jsx  api.jsx  AuthContext.jsx  ProtectedRoute.jsx
    Home.jsx  Events.jsx  EventDetails.jsx  SignIn.jsx  Register.jsx
    ParticipantDashboard.jsx  MyProfile.jsx  ParticipantMenu.jsx
    OrganizerDashboard.jsx  ManageEvents.jsx  OrganizerMenu.jsx
    AdminDashboard.jsx  Users.jsx  AdminMenu.jsx
    Navbar.jsx  EventForm.jsx  EventCard.jsx  Pagination.jsx  FestivalClock.jsx
  tests/
.gitignore
```

Use Express, Mongoose, dotenv, bcryptjs, jsonwebtoken and Node ES modules. connection.js validates environment, connects, awaits unique indexes and then listens on PORT. app.js exports Express independently for tests. Use React, Vite, React Router createBrowserRouter, Axios and React Hook Form with Zod. Keep import casing exact on Linux. Commit both lockfiles.

## Persistence

| Record | Fields and constraints |
|---|---|
| Festival | Fixed singleton ID, title, profileId P38, firstDate as Pakistan calendar YYYY-MM-DD, clockMinute as integer epoch minutes, datesLocked default false, revision. Derive days two and three by calendar arithmetic. |
| User | name, email trimmed and lowercased with unique index, passwordHash excluded from reads, role Participant/Organizer/Judge/Administrator, university and division A/B/C required for participants. |
| Session | unique token ID digest, userId, expiresAt, revokedAt. Check expiry and revocation on every restricted request. |
| Event | code unique immutable matching ^[A-Z0-9]+$, immutable ownerId referencing User, title, description, format, capacity, fee, openingMinute, closingMinute, published default false. No persisted computed state. |

Use trimmed nonempty names, titles and descriptions. Validate types before casting. Require whole numeric capacity 1–22 and fee 0–7000 inclusive. Reject blanks, fractions and invalid formats. Workshop capacity counts attendees, Competition capacity counts teams. No global uniqueness of titles. Never send private account data in event responses.

## Authentication

One sign-in for every role. Hash passwords with bcryptjs. Use short-lived signed JWT with subject, session ID and expiry in an HttpOnly SameSite cookie, Secure in production. Use same-origin /api via Vite proxy locally and a reverse proxy or Express static hosting in production. Validate Origin for writes and apply CSRF protection. Allow only configured origins. Use Axios credentials. Revoke session on Sign Out, clear cookie and client state, and guard history navigation. Never authorize from React or client-supplied role. Handle duplicate key errors even under races. Public registration fixes role to Participant. Provision initial admin privately.
