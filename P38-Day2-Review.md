# P38 · Day 2 local acceptance report

**READY FOR USER REVIEW — not released.** Source: CSC336 Task 2 P38 Interleaved phase 2, pages 1 and 2. This report supersedes the phase deferrals for implemented local work. No production inspection, account changes, deployment, remote Git operation or submission.

## Evidence key

- [F01–06](Backend/tests/integration/teams.test.js) and [E01–16](Backend/tests/integration/entries.test.js) are numbered in declaration order, expanding parameterized cases. F05/06 = Confirmed/Waiting. E02–05 = 2/3/5/6 members.
- [S01–16, T01–16, R01–12](Backend/tests/integration/p38.test.js) are named API tests. All backend integration tests use isolated MongoDB replica sets.
- [U01–36](Frontend/tests/p38.test.jsx) and [A01](Frontend/tests/teams.test.jsx) use controlled API responses to isolate UI behavior. [Router](Frontend/tests/router.test.jsx) includes Day 1 routes and the organizer rejection for Teams.
- [B01](Backend/tests/browser/p38.mjs) is **one** real end-to-end test, not a separate test per click. It uses the built React app, Express, temporary MongoDB and headless Chrome with separate sessions for administrator, two organizers and three participants. No API responses are mocked in B01.
- Backend entry points: [entry routes](Backend/routes/entryRoutes.js), [team routes](Backend/routes/participant/profileRoutes.js), [festival clock](Backend/services/festivalWrites.js). Storage: [entry snapshots](Backend/models/participant/Entry.js) and [teams, invitations, notices](Backend/models/participant/teams.js). Owner links: [Manage Events](Frontend/src/ManageEvents.jsx).
- VERIFIED PASS means the cited local checks passed, not that every possible input, browser or deployment was tested. The release rows are the submission checklist.

## Matrix and submission checklist

|ID|Requirement|PDF page|Backend|Frontend|Test ID|Actual result|Remaining issue|
|---|---|---:|---|---|---|---|---|
|P38-01|Individual workshops and whole competition teams each occupy one place|1|[Entries](Backend/services/entries.js)|[Registration](Frontend/src/Entries.jsx)|E03,E05,E12,B01|VERIFIED PASS|—|
|P38-02|Published event vacancies, queue size and personal status|1|[Entries](Backend/services/entries.js)|[Registration](Frontend/src/Entries.jsx)|R01,R02,U17,B01|VERIFIED PASS|—|
|P38-03|Request a place or wait when full; show confirmations and allowance|1|[Entries](Backend/services/entries.js)|[Registration](Frontend/src/Entries.jsx)|U01–03,U10,B01|VERIFIED PASS|—|
|P38-04|Form a named team only for a published open competition; creator captains|1|[Teams](Backend/services/teams.js)|[Teams](Frontend/src/Teams.jsx)|F01,T03,U23,B01|VERIFIED PASS|—|
|P38-05|Five members maximum including captain|1|[Teams](Backend/services/teams.js)|[Teams](Frontend/src/Teams.jsx)|F04,E05,U07|VERIFIED PASS|—|
|P38-06|One team per competition; different competitions allowed|1|[Teams](Backend/services/teams.js)|[Teams](Frontend/src/Teams.jsx)|F01,F03,T06,T12,U23|VERIFIED PASS|—|
|P38-07|Team code, captain, accepted roster, outstanding invitations and registration status|1|[Teams](Backend/services/teams.js)|[Teams](Frontend/src/Teams.jsx)|F02,U25,U28,B01|VERIFIED PASS|—|
|P38-08|Four confirmations across festival including closed events|1|[Entries](Backend/services/entries.js)|[Registration](Frontend/src/Entries.jsx)|E08,E12,R07,U10|VERIFIED PASS|—|
|P38-09|Team confirmation consumes one allowance for each member|1|[Entries](Backend/services/entries.js)|[Registration](Frontend/src/Entries.jsx)|E03,E05,E14,E15,B01|VERIFIED PASS|—|
|P38-10|Full event accepts waiting requests before close even at limit; waiting uses no allowance|1|[Entries](Backend/services/entries.js)|[Registration](Frontend/src/Entries.jsx)|E08,E10,R05,U03|VERIFIED PASS|—|
|P38-11|Organizer sees only owned events, including direct requests|1|[Entries](Backend/services/entries.js)|[Inspection](Frontend/src/Entries.jsx)|E01,E06,S02,S04,S06,U20,B01|VERIFIED PASS|—|
|P38-12|Owner capacity, occupancy, vacancies and queue size|1|[Entries](Backend/services/entries.js)|[Inspection](Frontend/src/Entries.jsx)|E03,E12,R07,U17,B01|VERIFIED PASS|—|
|P38-13|Ordered claims, rosters, statuses and all blocking members|1|[Entries](Backend/services/entries.js)|[Inspection](Frontend/src/Entries.jsx)|E07,E08,U17,U21,U22|VERIFIED PASS|—|
|P38-14|Existing eligible claims before new applicants; no eligible vacancy left|1|[Entries](Backend/services/entries.js)|[Registration](Frontend/src/Entries.jsx), [Inspection](Frontend/src/Entries.jsx)|E09,E10,E11|VERIFIED PASS|—|
|P38-15|Captain alone invites registered participants by email|1|[Teams](Backend/services/teams.js)|[Teams](Frontend/src/Teams.jsx)|F02,T01,T02,U24,U27|VERIFIED PASS|—|
|P38-16|Only current captain can revoke a pending invitation|1|[Teams](Backend/services/teams.js)|[Teams](Frontend/src/Teams.jsx)|F02,T08,U25|VERIFIED PASS|—|
|P38-17|No duplicate outstanding invitation or reserved place|1|[Teams](Backend/services/teams.js)|[Teams](Frontend/src/Teams.jsx)|F02,T04,T11|VERIFIED PASS|—|
|P38-18|Only intended recipient accepts or declines|1|[Teams](Backend/services/teams.js)|[Teams](Frontend/src/Teams.jsx)|F02,T05,S14,U30,U31,A01|VERIFIED PASS|—|
|P38-19|Invitation and revocation notices to invitees|1|[Teams](Backend/services/teams.js)|[Notices](Frontend/src/Notices.jsx)|F02,T04,B01|VERIFIED PASS|—|
|P38-20|Acceptance and refusal notices to captains|1|[Teams](Backend/services/teams.js)|[Notices](Frontend/src/Notices.jsx)|F03,T07,B01|VERIFIED PASS|—|
|P38-21|Only entrant, recorded captain or owner may withdraw before close|1|[Entries](Backend/services/entries.js)|[Registration](Frontend/src/Entries.jsx), [Inspection](Frontend/src/Entries.jsx)|E06,E07,E13,E14,S13,R07,U12,U13|VERIFIED PASS|—|
|P38-22|Owner must provide reason|1|[Entries](Backend/services/entries.js)|[Inspection](Frontend/src/Entries.jsx)|E06,R11,U18,U19,B01|VERIFIED PASS|—|
|P38-23|Settle across open events after withdrawal; never displace confirmed entries|1|[Entries](Backend/services/entries.js)|[Registration](Frontend/src/Entries.jsx), [Inspection](Frontend/src/Entries.jsx)|E10,E11,E14|VERIFIED PASS|—|
|P38-24|Largest total capacity first, then ascending text code (A10 before A2)|1|[Entries](Backend/services/entries.js)|[Inspection](Frontend/src/Entries.jsx)|E11|VERIFIED PASS|—|
|P38-25|Captain-only entry of all 3–5 accepted members|1|[Entries](Backend/services/entries.js)|[Registration](Frontend/src/Entries.jsx), [Teams](Frontend/src/Teams.jsx)|E02–05,S12,U02,U06,U07,B01|VERIFIED PASS|—|
|P38-26|Only open events accept entries; reject any exhausted member if vacant|1|[Entries](Backend/services/entries.js)|[Registration](Frontend/src/Entries.jsx)|E01,E08,E15,R03,U04,U08|VERIFIED PASS|—|
|P38-27|Concurrent capacity, allowance and duplicate-active protection|1|[Entries](Backend/services/entries.js)|[Registration](Frontend/src/Entries.jsx)|E12,E15,R04,R08,R09,U16|VERIFIED PASS|—|
|P38-28|Invalid and unauthorized operations leave records unchanged|1|[Entries](Backend/services/entries.js), [Teams](Backend/services/teams.js)|[Registration](Frontend/src/Entries.jsx), [Teams](Frontend/src/Teams.jsx)|E01,E06,E16,F02,S07–14,T09|VERIFIED PASS|—|
|P38-29|Per-member ID, code, original roster and captain retained|1|[Entries](Backend/services/entries.js)|[Registration](Frontend/src/Entries.jsx)|E06,E14,U11,B01|VERIFIED PASS|—|
|P38-30|Submission, actual confirmation time and current status; promote without replacing ID/time|1|[Entries](Backend/services/entries.js), [Transitions](Backend/services/entryTransitions.js)|[Registration](Frontend/src/Entries.jsx)|E07,E14,R06,U10,U11|VERIFIED PASS|—|
|P38-31|A then C then B, based on entrant or recorded submitting captain|2|[Entries](Backend/services/entries.js)|[Inspection](Frontend/src/Entries.jsx)|E03,E07,E14,U17|VERIFIED PASS|—|
|P38-32|Order same-division requests even in same festival minute|2|[Entries](Backend/services/entries.js)|[Inspection](Frontend/src/Entries.jsx)|E07,U21|VERIFIED PASS|—|
|P38-33|Blocked claim retains position while eligible followers advance|2|[Entries](Backend/services/entries.js)|[Inspection](Frontend/src/Entries.jsx)|E10,E11|VERIFIED PASS|—|
|P38-34|Joining or forming expires other pending invitations only in that competition|2|[Teams](Backend/services/teams.js), [Transitions](Backend/services/entryTransitions.js)|[Teams](Frontend/src/Teams.jsx)|F03,T06,T12|VERIFIED PASS|—|
|P38-35|Received versus sent history with competition, team, parties, time and every outcome|2|[Teams](Backend/services/teams.js)|[Teams](Frontend/src/Teams.jsx)|F02,F03,T07,T10,T14,U30–32,B01|VERIFIED PASS|—|
|P38-36|Waiting and confirmation lock roster and captaincy and expire team invitations|2|[Transitions](Backend/services/entryTransitions.js), [Teams](Backend/services/teams.js)|[Teams](Frontend/src/Teams.jsx)|F05,F06,E03,E13,U28,B01|VERIFIED PASS|—|
|P38-37|Both statuses active; no person twice in active entries for same event|2|[Entries](Backend/services/entries.js)|[Registration](Frontend/src/Entries.jsx)|E12,R04,R08,U09|VERIFIED PASS|—|
|P38-38|Withdrawal unlocks; only confirmed withdrawal releases place and allowance|2|[Entries](Backend/services/entries.js), [Transitions](Backend/services/entryTransitions.js)|[Registration](Frontend/src/Entries.jsx), [Teams](Frontend/src/Teams.jsx)|E06,E08,R05|VERIFIED PASS|—|
|P38-39|Repeated withdrawal has no effect; fresh ID and priority after re-entry|2|[Entries](Backend/services/entries.js)|[Registration](Frontend/src/Entries.jsx)|E06,E07,E12,E14|VERIFIED PASS|—|
|P38-40|Initial confirmed or waiting decision, promotion, withdrawal with reason, waiting expiry to entrants|2|[Transitions](Backend/services/entryTransitions.js)|[Notices](Frontend/src/Notices.jsx)|E03,E06,E13,E14,R11,U33,B01|VERIFIED PASS|—|
|P38-41|Exactly one dated notice per recipient/action with event and team or entry|2|[Transitions](Backend/services/entryTransitions.js), [Teams](Backend/services/teams.js)|[Notices](Frontend/src/Notices.jsx)|E06,E12–14,F02,R08,T04,U33|VERIFIED PASS|—|
|P38-42|Rejected and repeated actions add no notices|2|[Entries](Backend/services/entries.js), [Teams](Backend/services/teams.js)|[Notices](Frontend/src/Notices.jsx)|E06,E12,F02,R04,T05,T13|VERIFIED PASS|—|
|P38-43|Read status and unread counts persist on refresh and fresh login|2|[Teams](Backend/services/teams.js)|[Notices](Frontend/src/Notices.jsx)|F02,R10,R12,U34,U35,B01|VERIFIED PASS|—|
|P38-44|Unlocked members may leave; captain transfers to another accepted member first|2|[Teams](Backend/services/teams.js)|[Teams](Frontend/src/Teams.jsx)|F05,F06,T09,T10,U26,U27|VERIFIED PASS|—|
|P38-45|Membership changes only during open registration under festival clock|2|[Teams](Backend/services/teams.js), [Transitions](Backend/services/entryTransitions.js)|[Teams](Frontend/src/Teams.jsx)|E13,T15,T16,U29|VERIFIED PASS|—|
|P38-46|Process every crossed closing, expiring pending invitations and waiting entries at actual closing|2|[Transitions](Backend/services/entryTransitions.js)|[Teams](Frontend/src/Teams.jsx), [Notices](Frontend/src/Notices.jsx), [Registration](Frontend/src/Entries.jsx)|E13,T13,T14,R06,B01|VERIFIED PASS|—|
|P38-47|Unlock expired waiting teams; preserve confirmed entries|2|[Transitions](Backend/services/entryTransitions.js)|[Teams](Frontend/src/Teams.jsx), [Registration](Frontend/src/Entries.jsx)|E13,R07,U10,B01|VERIFIED PASS|—|
|P38-48|Refresh reflects persisted outcomes|2|[Entries](Backend/services/entries.js), [Teams](Backend/services/teams.js)|[Registration](Frontend/src/Entries.jsx), [Teams](Frontend/src/Teams.jsx), [Notices](Frontend/src/Notices.jsx), [Inspection](Frontend/src/Entries.jsx)|F02,R02,U04,U34,B01|VERIFIED PASS|—|
|P38-49|Role enforcement and direct links to protected views|2|[Auth](Backend/middleware/auth.js)|[Routes](Frontend/src/router.jsx) / [Menu](Frontend/src/Navbar.jsx)|S01–08,U20,B01,Router|VERIFIED PASS|—|
|P38-50|Mobile navigation|2|[Auth](Backend/middleware/auth.js)|[Routes](Frontend/src/router.jsx) / [Menu](Frontend/src/Navbar.jsx)|B01,Router|VERIFIED PASS|Chrome emulation; not physical hardware.|
|REL-1|Deploy over HTTPS|2|—|—|Release check 1|NOT TESTED|PENDING USER AUTHORIZATION|
|REL-2|Push the identical deployed version to main|2|—|—|Release check 2|NOT TESTED|PENDING USER AUTHORIZATION|
|REL-3|Leave at least one workshop open|2|—|—|Release check 3|NOT TESTED|PENDING USER AUTHORIZATION|
|REL-4|Leave at least one competition open|2|—|—|Release check 4|NOT TESTED|PENDING USER AUTHORIZATION|
|REL-5|Privately supply the actual live URL|2|—|—|Release check 5|NOT TESTED|PENDING USER AUTHORIZATION|
|REL-6|Privately supply the repository URL|2|—|—|Release check 6|NOT TESTED|PENDING USER AUTHORIZATION|
|REL-7|Privately supply the actual release commit ID|2|—|—|Release check 7|NOT TESTED|PENDING USER AUTHORIZATION|
|REL-8|Dedicated administrator access|2|—|—|Release check 8|NOT TESTED|PENDING USER AUTHORIZATION|
|REL-9|Dedicated Organizer 1 access|2|—|—|Release check 9|NOT TESTED|PENDING USER AUTHORIZATION|
|REL-10|Dedicated Organizer 2 access|2|—|—|Release check 10|NOT TESTED|PENDING USER AUTHORIZATION|
|REL-11|Dedicated participant access|2|—|—|Release check 11|NOT TESTED|PENDING USER AUTHORIZATION|
|REL-12|Submit credentials privately only|2|—|—|Release check 12|NOT TESTED|PENDING USER AUTHORIZATION|
|REL-13|Verify no credentials in GitHub|2|—|—|Release check 13|NOT TESTED|PENDING USER AUTHORIZATION|

## Results and reproducibility

|Final run|Passed|Failed|Skipped|
|---|---:|---:|---:|
|Backend Vitest, 13 files|449|0|0|
|Frontend Vitest, 10 files|167|0|0|
|Chrome, Node test runner|1|0|0|
|Total|617|0|0|

Dedicated Day 2 files alone: 6 + 16 + 44 backend, 1 + 36 frontend, 1 browser = **104**. Excludes the additional Teams role-denial case in the existing router suite. The other 512 cases are the Day 1 baseline (383 backend and 129 frontend, including updated participant menu expectations). No double counting of reruns. Production-mode local Vite build succeeded.

PowerShell, from project root, in separate shells. Browser dependency installed from the local npm cache only; installed Chrome required. Keep NODE_PATH aligned with the temporary installation directory.

~~~powershell
Set-Location Backend
$env:TEST_MONGODB_URI=' '
$env:MONGODB_URI='mongodb://127.0.0.1:1/unused'
$env:MONGOMS_RUNTIME_DOWNLOAD='false'
npm.cmd test -- --maxWorkers=2
~~~

~~~powershell
Set-Location Frontend
$env:VITE_API_BASE_URL='/api'
npm.cmd run build | Select-Object -Last 3
npm.cmd test -- --maxWorkers=2
~~~

~~~powershell
npm.cmd install --offline --ignore-scripts --no-audit --no-fund --prefix "$env:TEMP/p38-browser" playwright-core@1.66.0
Set-Location Backend
$env:TEST_MONGODB_URI=' '
$env:MONGODB_URI='mongodb://127.0.0.1:1/unused'
$env:MONGOMS_RUNTIME_DOWNLOAD='false'
$env:NODE_PATH="$env:TEMP/p38-browser/node_modules"
node --test tests/browser/p38.mjs
~~~

The temporary replica-set helper trims the blank external test override, generates a random test database and drops only that database. The browser harness checks loopback host and the test name before fixture creation. Chrome page requests are restricted to the local server. The test password and session secret are generated at runtime.

## Working tree inventory

Local branch day2-phase-2-1; cumulative Day 2 changes, unstaged and uncommitted. Phase 2.3 added the browser harness, both p38 test suites, Entries and Notices views and this report. It extended the registration read models, Teams, Manage Events, participant dashboard/menu, router, CSS and menu tests.

- Modified: [Backend/app.js](Backend/app.js)
- Modified: [Backend/routes/participant/profileRoutes.js](Backend/routes/participant/profileRoutes.js)
- Modified: [Backend/services/festivalWrites.js](Backend/services/festivalWrites.js)
- Modified: [Frontend/src/ManageEvents.jsx](Frontend/src/ManageEvents.jsx)
- Modified: [Frontend/src/ParticipantDashboard.jsx](Frontend/src/ParticipantDashboard.jsx)
- Modified: [Frontend/src/ParticipantMenu.jsx](Frontend/src/ParticipantMenu.jsx)
- Modified: [Frontend/src/router.jsx](Frontend/src/router.jsx)
- Modified: [Frontend/src/styles.css](Frontend/src/styles.css)
- Modified: [Frontend/tests/router.test.jsx](Frontend/tests/router.test.jsx)
- New: [Backend/models/participant/Entry.js](Backend/models/participant/Entry.js)
- New: [Backend/models/participant/teams.js](Backend/models/participant/teams.js)
- New: [Backend/routes/entryRoutes.js](Backend/routes/entryRoutes.js)
- New: [Backend/services/entries.js](Backend/services/entries.js)
- New: [Backend/services/entryTransitions.js](Backend/services/entryTransitions.js)
- New: [Backend/services/teams.js](Backend/services/teams.js)
- New: [Backend/tests/browser/p38.mjs](Backend/tests/browser/p38.mjs)
- New: [Backend/tests/integration/entries.test.js](Backend/tests/integration/entries.test.js)
- New: [Backend/tests/integration/p38.test.js](Backend/tests/integration/p38.test.js)
- New: [Backend/tests/integration/teams.test.js](Backend/tests/integration/teams.test.js)
- New: [Frontend/src/Entries.jsx](Frontend/src/Entries.jsx)
- New: [Frontend/src/Notices.jsx](Frontend/src/Notices.jsx)
- New: [Frontend/src/Teams.jsx](Frontend/src/Teams.jsx)
- New: [Frontend/tests/p38.test.jsx](Frontend/tests/p38.test.jsx)
- New: [Frontend/tests/teams.test.jsx](Frontend/tests/teams.test.jsx)
- New: [P38-Day2-Review.md](P38-Day2-Review.md)
- New: [P38-Phase-2.1.md](P38-Phase-2.1.md)
- New: [P38-Phase-2.2.md](P38-Phase-2.2.md)

## Review notes

- The first browser harness run failed before startup because the origin array was empty. The fixture now supplies a loopback origin and adds the actual ephemeral port. The first expanded backend run had one incorrect expectation in T06: formation may win with 201 or acceptance with 200. The corrected case verifies the winning team, invitation outcome and losing 409. Final reruns passed.
- Same-minute order uses committed festival revision. Settlement counts all confirmations, orders open vacancies by capacity descending and binary code ascending, then A/C/B and revision; each promotion immediately consumes allowance. No skipped blocked claim can become eligible through another promotion. Race and injected rollback cases: F03–04, E12, E15–16, T04–06, R03, R08–09.
- Chrome checked 320, 390, 834, 1200 and 1440 CSS pixels on selected views, mobile menu keyboard navigation, direct links, reloads, separate-login unread counts, owner denial, promotion and clock expiry. Not a physical handset, full keyboard accessibility audit or cross-browser certification.
- History preserves original member and captain IDs. Display names resolve from current profiles, not a frozen spelling. An existing persistent database with the obsolete Phase 2.1-only notice index would require reconciliation before reuse; no persistent database was migrated.
- No known failing local cases. Local source scan and Git checks are not a remote history or production audit. No release URL, commit or credentials are asserted.
