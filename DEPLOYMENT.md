# Deployment: University Technology Festival (P38)

> **Task 3 assessment freeze:** The legacy Task 1 setup below is historical context, not authorization to run its production commands. Do not push, deploy, rotate production credentials or change Atlas access. The [Task 3 verification report](TASK-3-FINAL-VERIFICATION.md) contains the gated future deployment and rollback sequence.

**Architecture:**
- **Frontend:** Vercel (`Frontend/`), with Vite as the build tool.
- **Backend:** Render (`Backend/`), running Express.
- **Database:** MongoDB Atlas, database `fifth_dimension`.
- **Repository:** the private GitHub repository, branch `main`.

**How requests flow.** The browser only talks to the Vercel site.
- Vercel serves the built app and forwards every `/api/...` request to the Render service (see `Frontend/vercel.json`).
- To the browser, the API and its HttpOnly session cookie therefore stay same-origin. Nothing changes in the Axios code: it keeps calling relative `/api`.
- Origin protection, session revocation and role checks stay in Express.

Never put passwords, the Atlas URI or `ACCESS_TOKEN_SECRET` in GitHub, in Vercel frontend variables or in this file.

## 1. Before you start

1. Decide the final festival dates and release time (open decision A4). Publishing the first event **permanently locks** the festival dates.
2. If the Atlas password was ever shared outside `Backend/.env`, rotate it in Atlas first: open **Database Access**, edit the user and set a new password. Then update `Backend/.env` locally.
3. Run the local checks from the project root:
   ```
   npm --prefix Backend ci
   npm --prefix Backend test
   npm --prefix Frontend ci
   npm --prefix Frontend test
   npm --prefix Frontend run build
   ```

## 2. Commit and push to GitHub (main)

```
git status                      # confirm no .env file and no dist or node_modules folder is listed
git add -A
git commit -m "Complete P38 Task 1: public discovery, redesign, seed and deployment setup"
git push origin main
git rev-parse HEAD              # the commit ID to deploy and to submit
```

- In GitHub, open **Settings**, then **General**, then **Danger Zone**, and confirm the visibility is **Private**.

## 3. MongoDB Atlas network access for Render

Render's free and standard services have no fixed outgoing IP addresses.
1. In Atlas, open **Network Access** and choose **Add IP Address**.
2. Add `0.0.0.0/0`, with the comment "Render".

Access still requires the database user's password. If you use a Render plan with static outbound IPs, add only those addresses instead.

Atlas clusters are replica sets, so the app's required transactions are available. The `/api/health` check confirms this after deploy.

## 4. Render (backend)

Create the service:
1. Choose **New**, then **Web Service**, and connect the GitHub repository.
2. Fill in these settings:

| Setting | Value |
|---|---|
| Branch | `main` |
| Root Directory | `Backend` |
| Runtime | Node |
| Build Command | `npm ci` |
| Start Command | `node connection.js` |
| Health Check Path | `/api/health` |
| Instance type | Any. The free plan sleeps when idle; the first request then takes about a minute. |

Add these under **Environment**, all marked as secret where Render offers it:

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGODB_URI` | Your Atlas connection string, including `/fifth_dimension` as the database name |
| `ACCESS_TOKEN_SECRET` | A new random value of at least 32 characters, for example from `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `APP_ORIGIN` | The exact Vercel site origin, for example `https://your-project.vercel.app`, with no trailing slash. For several origins, separate them with commas. |
| `NODE_VERSION` | `22.12.0` or newer (`package.json` requires Node 22.12 or later) |

Leave `PORT` unset: Render provides it, and the server listens on `0.0.0.0:$PORT`.

**Why the backend works without `Frontend/dist`.** When no built frontend sits beside it, the server logs `No Frontend/dist build found: serving the API only.` and serves the API only. This was verified locally in production mode:
- health returned 200 with transactions true;
- a write from a foreign origin was rejected with 403;
- the allowed origin reached the sign-in check.

**After the first deploy:**
1. Open `https://<your-service>.onrender.com/api/health`.
2. Expect `{"status":"ready","database":"connected","transactions":true}`.
3. Note the exact Render URL.

## 5. Vercel (frontend)

1. Edit `Frontend/vercel.json`. Replace `https://REPLACE-WITH-YOUR-RENDER-SERVICE.onrender.com` with your real Render URL. Keep the `/api/:path*` ending.
2. Commit and push that change. The deployed commit must include it.
3. In Vercel, choose **Add New**, then **Project**, and import the repository with these settings:

| Setting | Value |
|---|---|
| Root Directory | `Frontend` |
| Framework Preset | Vite |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Install Command | Default (`npm install`) or `npm ci` |
| Environment variables | None. Leave `VITE_API_BASE_URL` unset, so the app keeps relative `/api` calls. |

`vercel.json` makes two rewrites:
- **API proxy:** `/api/*` goes to Render, which keeps the session cookie first-party and same-origin.
- **SPA fallback:** every other path that isn't a built file goes to `index.html`. Deep links such as `/events/A10` and `/admin/users` therefore survive a refresh.

Finally, take the production Vercel URL, for example `https://your-project.vercel.app`, and set it as `APP_ORIGIN` on Render (section 4). Then redeploy Render so it picks up the value. Writes from any other origin are rejected with 403.

## 6. Live database and seed

Run these from your own computer, with `Backend/.env` pointing at Atlas. Each command is safe to repeat: it never deletes or overwrites records.

1. Fill in the private seed values in `Backend/.env`, which is git-ignored:
   ```
   SEED_ADMIN_NAME=        SEED_ADMIN_EMAIL=        SEED_ADMIN_PASSWORD=
   SEED_ORGANIZER_A_NAME=  SEED_ORGANIZER_A_EMAIL=  SEED_ORGANIZER_A_PASSWORD=
   SEED_ORGANIZER_B_NAME=  SEED_ORGANIZER_B_EMAIL=  SEED_ORGANIZER_B_PASSWORD=
   SEED_FESTIVAL_TITLE=    # optional; defaults to University Technology Festival
   ```
2. Read-only readiness report. It changes nothing:
   ```
   npm --prefix Backend run seed -- --check
   ```
3. Create the three dedicated accounts. Existing accounts are left untouched; festival and events are not touched:
   ```
   npm --prefix Backend run seed -- --accounts
   ```
4. **Only after you confirm the final dates**, run the fixture. This configures the festival and permanently locks its dates:
   ```
   npm --prefix Backend run seed -- --fixture --first-date YYYY-MM-DD --confirm-lock-dates
   ```
   The fixture runs only on a database with no festival and no events. If the full fixture is already there, it reports that and changes nothing. Any other existing data is refused without changes. It then does the following, all through the normal validation and publication rules:
   - Sets the initial clock to the first date − 19 days, 09:00 PKT.
   - Creates the RELEASE.md events as drafts: 7 to publish, plus one private draft per organizer.
   - Publishes the 7. This locks the dates.
   - Advances the clock once, to the first date − 10 days, 12:00 PKT. That is more than seven days before the festival.
   With `--first-date 2027-05-20` it reproduces the RELEASE.md table exactly.
5. Run `--check` again. It must end with `Submission data: ready.`, which requires all of:
   - at least 7 published events;
   - both formats;
   - Upcoming, Open and Closed states;
   - a clock at least 7 days before the festival.

## 7. Fresh-browser production verification

Use a private or incognito window on the Vercel URL, on desktop and on a phone.

1. **Home** shows:
   - the festival title, the three dates, P38 and the stored clock;
   - a published total of 7;
   - deadlines D1, A10, A2 (with the RELEASE.md dates);
   - Browse Events, Register and Sign In.
2. **Events:**
   - Shows 7 matching events, with A10, A2, C1, B1, D1, E1 on page 1 and F1 on page 2.
   - Search `  lab  ` with Workshop and Open gives A10 and A2.
   - Clear Filters restores the full catalog.
   - Reload a filtered address and confirm the filters are kept.
3. **Event Details:** open `/events/B1` directly and reload. You should see 10 teams, PKR 7,000, the organizer name and Closed. `/events/A3` (a draft) shows Event not found.
4. **Register** a participant, then **Sign In**. The Participant Dashboard shows the Open events A10 and A2. My Profile saves name and university.
5. **Organizer A:** 2 Open, 1 Closed, 1 Upcoming, 1 Draft. **Organizer B:** 0 Open, 1 Closed, 2 Upcoming, 1 Draft. Each sees only their own events.
6. **Administrator:**
   - Events by state: Draft 2, Upcoming 3, Open 2, Closed 2.
   - Dates show as Locked.
   - Users can search and filter.
   - Do **not** Advance Clock on the live site after seeding: the clock never moves back.
7. **Sign Out:** after it, Back and reload must not show restricted pages.
8. Compare `git rev-parse HEAD` with the commit shown in the Vercel and Render deployment pages. Both must be the same commit.

## 8. Private submission package

Send these only through the private submission channel, never in GitHub:

| Item | Value |
|---|---|
| Live HTTPS URL | The Vercel production URL |
| Repository URL | https://github.com/Laraibkhalid111/The-Fifth-Dimension-2027 (private; grant the assessor access if required) |
| Deployed commit ID | Output of `git rev-parse HEAD` for the deployed commit |
| Administrator | `SEED_ADMIN_EMAIL` / password |
| Organizer A | `SEED_ORGANIZER_A_EMAIL` / password |
| Organizer B | `SEED_ORGANIZER_B_EMAIL` / password |

Before sending, sign in with each of the three accounts on the live site.
