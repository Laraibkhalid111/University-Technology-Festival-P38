# P38 Task 3 — Phase 1 (local only)

Task 2 baseline: 65caf1092603be03c850929077c0978164ca0344, confirmed by the submitter. Original branch: day2-phase-2-1. Work branch: task-3. No commit, push, deployment, production connection or production backfill is authorized.

The [Phase 2 successor report](TASK-3-PHASE-2.md) retains every PDF clause and records the Phase 2 locations and verification. This document remains the Phase 1 baseline.

The [Phase 3 implementation](TASK-3-PHASE-3.md) and [consolidated verification](TASK-3-FINAL-VERIFICATION.md) extend this baseline without replacing it.

## Read-only audit

- Existing Express role and ownership checks, React protected routes, Karachi wall-clock conversion, three locked festival dates, public catalog/details, publication and registration windows, team/captain/invitation rules, allowance of four and transactional entry/notice transitions are reusable.
- The existing queue already prioritizes capacity, event code, division and sequence, and updates allowance on each award. It needs persisted session checks and an additional trigger after allocation changes.
- The festival revision is incremented as the first write in event and entry transactions. This is a shared database write point that can serialize scheduling checks with confirmations, promotion and updates, not an application-process lock.
- Judge accounts exist; allocation, venue, judge commitments, invoices, durable operation receipts and allocation audit do not exist at the baseline.
- Entries have a stored confirmation minute; published fee and registration window cannot normally change once opened. No production records were inspected. Legacy rows with insufficient or inconsistent data must be reported, not guessed.
- Backend integration tests use the existing MongoDB memory replica set runner; a disposable loopback replica set reached writable primary using the installed binary. The baseline seed/administrator scripts read the Atlas-capable server configuration and must not be run as-is. The existing test-URI comparison does not reliably exclude remote targets.

## Pre-implementation traceability checklist

Exact source text is from the supplied CSC336_Task_3_P38.pdf. Full payment, attendance, judging and deployment work stays outside Phase 1.

| ID | Page | Exact relevant wording | Phase and planned verification |
|---|---:|---|---|
| P1-01 | 1 | The University Technology Festival opens its three-day program to the public. Visitors can browse by day and venue, open an event and see its remaining places. A published event awaiting allocation remains available for registration and is identified as unscheduled. Participants see their confirmed sessions in time order, with waiting entries and unscheduled commitments shown separately. | 1: program read API, catalog/details and participant UI; integration and browser tests |
| P1-02 | 1 | Each confirmed entry carries one invoice, including entries confirmed before the program was released. The fee falls by 15% when confirmation occurs strictly before the midpoint of the registration window. The original confirmation time determines the amount due, even if a team spent time on the waiting list. Round the resulting charge to the nearest whole rupee, rounding halves up. | 1: confirmation, pricing and backfill; rounding/midpoint and database tests |
| P1-03 | 1 | The administrator maintains a unique code, name and positive seat count for each venue. A workshop needs one seat for each advertised place. A competition needs 5 seats for every team it can admit, regardless of current enrollment. A capacity reduction must preserve every existing allocation. | 1: venue operations and capacity checks; validation and concurrent write tests |
| P1-04 | 1 | The organizer assigns each owned event to one venue on one festival day. Sessions begin and end on the hour or half hour between 09:00 and 18:00 Pakistan time and must have positive duration. An event may move but cannot revert to unscheduled status. Back-to-back sessions are permitted. A venue, confirmed participant or assigned judge cannot be booked for overlapping sessions. | 1: allocations, interval checks and roles; boundary/overlap tests |
| P1-05 | 1 | An entry with a zero charge is settled immediately. | 1: confirmation/invoice tests |
| P1-06 | 1 | A move that conflicts with an existing commitment must identify the affected records to the organizer without exposing another event’s private roster. A rejected move leaves the original program intact. First allocation and each successful move notify the confirmed participants of the affected event. | 1: conflict response, transaction rollback and notices; privacy/recipient/replay tests |
| P1-07 | 1 | Two organizers may be viewing the same available venue. If incompatible reservations arrive together, only one may succeed. A change based on an obsolete version of a session must be rejected, even if the requested time is otherwise available. The organizer must be able to retrieve the current allocation. | 1: live concurrent requests and version retrieval |
| P1-08 | 1 | A conflict involving even one member prevents confirmation. It does not prevent joining a full event’s queue. After a schedule change or withdrawal, open events with eligible waiting claims receive vacancies with the largest entry capacity first, breaking ties by ascending event code. Within each event, division priority is A, C, B, highest first, followed by original queue order. An award immediately counts against each member’s allowance of 4. Skipped claims retain their places. | 1: existing registration and queue; eligibility, priority and concurrency tests |
| P1-09 | 2 | Each scheduled competition requires three distinct judges selected by its organizer. | 1: judge role, ownership, distinctness and booking tests |
| P1-10 | 2 | Simultaneous decisions must respect every balance and capacity limit. Repeating a completed operation must not repeat its financial, allocation or notification effects. Reuse of a transaction ID for a different operation must be rejected. Identical requests retried after a lost response must leave one recorded outcome. | 1 for allocations, entries, invoices and notices; extend in 2–3 |
| P1-11 | 3 | The administrator can trace allocations, payments, cancellations and rulings by event and action, with actor, festival time and before-and-after values. Identify automated actions as System. | 1 for allocations, 2 for payments/cancellations, 3 for rulings |
| P1-12 | 3 | React must use a deployed Node.js and Express API backed by MongoDB. The server enforces permissions and computes outcomes. Independent sessions must agree after refresh. | 1 local API/UI and independent sessions; production deployment only in 3 after approval |
| P1-13 | 3 | Document the API operations used by the application in the repository. Keep credentials out of GitHub. | 1 for Phase 1 endpoints; all phases maintain |
| P2-01 | 1–2 | Simulated payment, eligible payer, statement access after withdrawal; verification/rejection, unique references and replacements. | 2 |
| P2-02 | 2 | Attendance opening, immutable schedule and roster, settled-entry attendance, complete final attendance, qualification and exclusion reasons. | 2 |
| P2-03 | 2 | Withdrawal entitlement, organizer/voluntary amounts, voids, fresh later statement; cancellation, released commitments, notices and queue settlement; full cancellation entitlements and installment limits. | 2 |
| P2-04 | 3 | Entry financial statements and administrator lookup; joint organizer/event report, status counts, receipts, refunds and net cash. | 2 |
| P3-01 | 2–3 | Judge scope, progress, assignment lock, private drafts, competition-only scores, complete submissions and immutable revisions. | 3 (attendance itself in 2) |
| P3-02 | 3 | Three-judge criterion averages, weights, ranking tie breaks, presentation rounding, owner publication, version history, notifications and member visibility. | 3 |
| P3-03 | 3 | Captain appeals, one criterion, written grounds and the 18-hour window; administrator ruling, current-version review, certified replacement, new ranking only on acceptance and required notifications. | 3 |
| P3-04 | 3 | Final HTTPS deployment, private submission of URLs/repository/commit and dedicated assessment access, including three judges. | 3 only with separate authorization |

## Verified implementation map

The ID and exact wording for P1-01 through P1-13 are in the checklist above. The two tables together form the traceability matrix; the later-phase table below expands the deferred entries to the exact clauses.

| ID | Page | Module | Backend location | Frontend location | Evidence | Status / remaining issues |
|---|---:|---|---|---|---|---|
| P1-01 | 1 | Public and participant programs | [catalog.js](Backend/services/catalog.js), readProgram/getPublishedEvent; [entries.js](Backend/services/entries.js), registrations | [Program.jsx](Frontend/src/Program.jsx), [EventDetails.jsx](Frontend/src/EventDetails.jsx), [Entries.jsx](Frontend/src/Entries.jsx) | S15 (database/API); B01 (real browser filters, detail link, availability, chronological groups and refreshed sessions) | Implemented and verified locally. |
| P1-02 | 1 | Invoice creation and historical backfill | [Entry.js](Backend/models/participant/Entry.js), [entryTransitions.js](Backend/services/entryTransitions.js), [invoices.js](Backend/services/invoices.js), [backfillInvoices.js](Backend/scripts/backfillInvoices.js) | [Entries.jsx](Frontend/src/Entries.jsx), history invoice fields | I01–I03, S09, S13, S16, S18–S20, S23; isolated CLI check/apply/repeat | Implemented and verified locally. Existing production records were not inspected; any future data cutover is separate. |
| P1-03 | 1 | Venue management and advertised seating | [Venue.js](Backend/models/admin/Venue.js), [scheduling.js](Backend/services/scheduling.js), saveVenue; [commitments.js](Backend/services/commitments.js), seatsRequired; [eventWrites.js](Backend/services/eventWrites.js), updateEvent | [Venues.jsx](Frontend/src/Venues.jsx), [Schedule.jsx](Frontend/src/Schedule.jsx) | S01–S03, S24; B01 venue administration | Implemented locally. |
| P1-04 | 1 | Allocation and rescheduling | [scheduling.js](Backend/services/scheduling.js), readScheduleInput/getSchedule/saveSchedule; [commitments.js](Backend/services/commitments.js), conflicts | [Schedule.jsx](Frontend/src/Schedule.jsx), [EventEditor.jsx](Frontend/src/EventEditor.jsx) | S04–S11, S21–S22; B01 | Implemented and verified locally. Phase 2 owns the attendance lock. |
| P1-05 | 1 | Zero-charge settlement | [invoices.js](Backend/services/invoices.js), invoiceAt | [Entries.jsx](Frontend/src/Entries.jsx) | I02, S20 | Implemented and verified locally. |
| P1-06 | 1 | Conflict disclosure, rollback and notices | [commitments.js](Backend/services/commitments.js), rejectConflicts; [scheduling.js](Backend/services/scheduling.js), saveSchedule; [teams.js](Backend/models/participant/teams.js), Notice | [Schedule.jsx](Frontend/src/Schedule.jsx), [Notices.jsx](Frontend/src/Notices.jsx) | S05–S07, S11–S12, S16, S21–S22; B01 | Implemented and verified locally. |
| P1-07 | 1 | Database concurrency and schedule versions | [festivalWrites.js](Backend/services/festivalWrites.js), withFestivalTransaction; [scheduling.js](Backend/services/scheduling.js), saveSchedule | [Schedule.jsx](Frontend/src/Schedule.jsx) | S03, S08–S12, S21–S22; B01 obsolete-form flow | Implemented and verified locally. |
| P1-08 | 1 | Entry conflicts and cross-event promotion | [entries.js](Backend/services/entries.js), settle/submit/withdraw; [commitments.js](Backend/services/commitments.js) | [Entries.jsx](Frontend/src/Entries.jsx) | S09, S13–S15, S19, S21, S23; [entries.test.js](Backend/tests/integration/entries.test.js) covers event capacity/code order, A/C/B and FIFO, skipped claims, last allowance and concurrent settlement | Implemented and verified locally. Phase 2 adds cancellation-triggered promotions and financial withdrawal effects. |
| P1-09 | 2 | Judge assignment | [scheduling.js](Backend/services/scheduling.js), getSchedule/saveSchedule; [Event.js](Backend/models/organizer/Event.js), judgeIds; [commitments.js](Backend/services/commitments.js) | [Schedule.jsx](Frontend/src/Schedule.jsx) | S07, S10, S21–S22; B01 | Implemented and verified locally. Phase 3 owns evaluation progress and assignment lock. |
| P1-10 | 2 | Replay, transaction consistency and capacity | [operations.js](Backend/services/operations.js), once; [festivalWrites.js](Backend/services/festivalWrites.js); [entries.js](Backend/services/entries.js); [scheduling.js](Backend/services/scheduling.js) | [useIdempotentWrite.js](Frontend/src/useIdempotentWrite.js) | S03, S08–S12, S20–S24; existing [entries.test.js](Backend/tests/integration/entries.test.js) verifies rollback, race for last capacity/allowance and nonpartial teams | Phase 1 implemented locally. Payment, refund and appeal operation effects are deferred. |
| P1-11 | 3 | Allocation audit | [Audit.js](Backend/models/admin/Audit.js), [audit.js](Backend/services/audit.js), [schedulingRoutes.js](Backend/routes/schedulingRoutes.js) | [Venues.jsx](Frontend/src/Venues.jsx), AllocationAudit | S16–S17, B01; system actor verified via the reusable audit writer, not a fabricated automatic allocation flow | Implemented and verified locally for allocations. |
| P1-12 | 3 | Backend authority and independent sessions | [app.js](Backend/app.js), [schedulingRoutes.js](Backend/routes/schedulingRoutes.js), [entryRoutes.js](Backend/routes/entryRoutes.js) | [router.jsx](Frontend/src/router.jsx) and real JSON API calls | S01, S04, S15–S16, B01 | Local API/database verification passed. Deployed verification is deferred to Phase 3 and prohibited now. |
| P1-13 | 3 | API documentation and secret handling | [API.md](API.md), [localDatabase.js](Backend/utils/localDatabase.js) | Not applicable | Documented routes cross-checked with Express; D01–D02; local-only scripts verified to reject missing and remote targets | Implemented and verified locally; no GitHub write. |

### Deferred clauses — exact wording

No endpoint, feature, or test result is claimed for these clauses in Phase 1. Where an exact source paragraph crosses phases, the status applies only to the indicated deferred portion.

| ID | Page | Exact PDF requirement | Phase / module | Implementation and tests |
|---|---:|---|---|---|
| P2-01a | 1 | The workshop entrant or the captain recorded at confirmation may submit a simulated payment for the entire outstanding balance. All members on the submitted roster retain access to their statement, including after withdrawal. No real payment is involved. | 2 — Payment and statements | Deferred to Phase 2. Zero-charge settlement in the same paragraph is P1-05. |
| P2-01b | 2 | The administrator may verify or reject a pending payment, recording a reason for rejection. Only one submission may be pending per entry. References are unique across the festival after trimming and ignoring case, even after rejection. A replacement requires a fresh reference. A settled invoice cannot accept further payments. | 2 — Payment decisions | Deferred to Phase 2. |
| P2-02a | 2 | After registration closes, the organizer may open attendance for a scheduled event using the festival clock. This fixes the venue, session and roster. Every confirmed member must receive a present or absent decision before attendance becomes final. Only members of fully settled entries may be marked present. Final attendance cannot be revised. | 2 — Attendance and locking | Deferred to Phase 2. |
| P2-03a | 2 | A voluntary withdrawal creates a refund entitlement of 80% of the verified payment, rounded to the nearest rupee with halves rounded up. An organizer’s withdrawal entitles the payer to the full verified amount. Void any outstanding balance and pending submission. A later registration has its own statement. | 2 — Withdrawal finance | Deferred to Phase 2. |
| P3-01a | 2 | A judge sees only assigned competitions, session details, eligible teams and personal evaluation progress. Assignments become fixed when the first evaluation is submitted. A workshop records attendance without competitive scores. | 2 attendance; 3 judge workflow | Deferred to Phase 2 / Deferred to Phase 3. Three distinct judge assignments are P1-09. |
| P2-03b | 2 | The administrator may cancel a published event until attendance opens. Cancellation releases its venue, judges and active entries. Record those entries as withdrawn, end all pending invitations and remove the session from active schedules. Preserve the public cancellation record. Settle eligible claims elsewhere without admitting anyone to the canceled event. | 2 — Cancellation | Deferred to Phase 2. |
| P2-03c | 2 | Every verified payment for a canceled event becomes fully refundable, including payments on previously withdrawn entries. This entitlement replaces any earlier entitlement. Deduct amounts already refunded. The administrator may settle a refund in installments, each with a distinct transaction ID. No installment may exceed the unpaid entitlement. | 2 — Refunds | Deferred to Phase 2. |
| P2-02b / P3-01b | 2 | A team qualifies only if its captain and at least 75% of the submitted roster are present, counting the captain once and rounding the required headcount up. Excluded teams see the reason and receive no rank. Judges may save private drafts and submit scores only for eligible teams after attendance is final. | 2 qualification; 3 scoring | Deferred to Phase 2 / Deferred to Phase 3. |
| P2-03d | 2 | A canceled event cannot be reopened. Cancellation voids unpaid balances and pending payments and notifies every affected entrant, including anyone whose refund changed. An administrator must be able to distinguish a payment verified before cancellation from one still awaiting a decision at cancellation. | 2 — Cancellation finance and notices | Deferred to Phase 2. |
| P3-01c | 3 | Each judge assigns whole scores from 0 through 100 for Design, Execution and Impact. A submission requires all three. Judges may revise their own submissions before publication. Preserve each submitted version with its author and festival time. An unfinished revision never replaces a submitted score. | 3 — Score entry and versions | Deferred to Phase 3. |
| P2-04 | 3 | Participants can inspect the original fee, discount, charge, verified amount, balance, refund entitlement, installments and refund still due. Administrators can retrieve the same history by entry ID or payment reference. Filter reports jointly by organizer and event. Show entry counts by status, verified receipts, refunds paid, refunds outstanding and net cash retained (receipts less refunds paid). | 2 — Statements and reports | Deferred to Phase 2 except original invoice fee, discount and charge now visible to participants. |
| P3-02a | 3 | For each criterion, average the three current judge submissions. Design contributes 45%, Execution 20% and Impact 35%. Rank teams by descending unrounded total, then higher unrounded Execution average, then earlier original entry submission order. Assign consecutive ranks from one. Display scores to two decimals, rounding halves up. | 3 — Ranking | Deferred to Phase 3. |
| P3-02b | 3 | Only the event owner may publish results once every eligible team has three submitted evaluations and at least one team qualifies. Unpublished evaluations remain private to their authors. Publication locks ordinary edits, records the first immutable ranking and notifies every eligible member. Visitors can select a competition and publication version. Members can also see their criterion averages, rank and score. | 3 — Publication | Deferred to Phase 3. |
| P3-03a | 3 | The recorded captain of a ranked team may challenge one criterion once per competition, with written grounds. The appeal window begins at first publication and ends exactly 18 festival hours later, excluding the closing instant. A new publication never restarts it. Timely appeals remain actionable after closing. | 3 — Appeal intake | Deferred to Phase 3. |
| P3-03b | 3 | The administrator rules once per appeal with reasons. A decision based on a superseded ranking requires a fresh review of the current version. Acceptance replaces the disputed average with a different certified whole score from 0 to 100. Preserve judge records and earlier rulings. Publish one new ranking of all teams for each acceptance. Rejection leaves the ranking intact. Notify the appellant and every member whose rank or displayed score changed. | 3 — Rulings and resulting publications | Deferred to Phase 3. |
| P2/P3-X | 2–3 | See exact P1-10 (transactions) and P1-11 (audit) clauses above. Their payment/cancellation and appeal effects are outside Phase 1. | 2–3 — Cross-cutting | Deferred to Phase 2 / Deferred to Phase 3. |
| P3-04 | 3 | Deploy the final commit on the existing HTTPS site. Privately submit the site and API base URLs, repository and commit ID, plus dedicated assessment access for each role, including three judges. | 3 — Deployment and submission | Deferred to Phase 3 and separately prohibited without approval. |

## Database and operation notes

- New collections: venues (unique code; venue revision for seating/booking serialization), audits (event, action, actor, festival minute and snapshots; event-code/action/time index) and operations (database-unique transaction ID as _id; recorded actor, operation, request fingerprint text and reply).
- Additive event fields: allocation with venue, day, start and end; allocationVersion defaults to 0; and judgeIds. Added event indexes on session day/start/end and allocated venue. Existing unscheduled events do not need records synthesized.
- An invoice is embedded once per entry. Added a status/event lookup index. Notices can reference the allocation audit record; a partial unique index on allocationAudit/action/recipient prevents duplicate effects without altering old invitation and entry indexes.
- An existing singleton festival revision is still the first write for scheduling, registration, promotion, and related edits. MongoDB transactional write conflicts cause a retry with a fresh view, so checks are not merely preflight reads. Bookings and venue edits also both write the venue revision, including when venue maintenance races with initial festival configuration. Allocation writes, notices, audit, queue changes and receipts share the transaction.
- Pricing uses the stored epoch minute and compares twice the elapsed time to the window length, preserving half-minute midpoints. Whole-rupee half-up rounding is integer arithmetic for supported fees. An invoice is not recalculated after confirmation.
- For a local backfill, set TASK3_LOCAL_MONGODB_URI in an ignored private configuration file or in the process environment. This must name a fifth_dimension_task3 database on a loopback replica set. From [Backend](Backend), use npm run backfill:invoices -- --check first; then use --apply only on the isolated database. The command reports eligible, created, existing and incomplete records. It does not infer a confirmation timestamp from any other record. Current production historical completeness has not been measured.
- Local development: npm run dev in [Backend](Backend) reads an ignored .env.task3.local containing TASK3_LOCAL_MONGODB_URI, an independent ACCESS_TOKEN_SECRET and a local APP_ORIGIN such as http://localhost:5173. Run the Vite dev command in [Frontend](Frontend); its default proxy is local. No private environment file was changed. Existing application test commands use their separate loopback replica set; no production credentials are required.
- Existing regression assertions were updated only where Phase 1 changes the intended contract: menus now include the required Program and administrator venue destinations, and entry mutator assertions now also check the new idempotency header. No baseline test was removed.

## Final local verification

| Check | Final result |
|---|---|
| Complete backend suite | 493 passed, 0 failed, 0 skipped (15 suites). Includes 451 existing regression tests and 42 new cases: 26 API/database integration and 16 invoice/configuration unit cases. |
| Backend concurrency | All nine new parallel request scenarios passed on a real, disposable MongoDB replica set: S03, S08–S11, S20–S21, S23–S24. The existing concurrent allowance, queue, withdrawal, and transaction rollback tests also passed. |
| Complete frontend suite | 167 passed, 0 failed, 0 skipped (10 suites). |
| Real Chromium integration | 2 journeys passed, 0 failed, 0 skipped: the existing P38 journey and B01, which uses independent organizer and public browser sessions and a mobile-width participant view. |
| Production frontend build | Passed locally (233 modules transformed by Vite); build was not deployed. |
| Backfill CLI and script guards | Disposable replica set: seed check, invoice dry run, apply and re-apply passed; the deliberately incomplete fixture was identified and left unchanged. Seed, administrator creation and backfill entry points rejected missing and nonlocal targets before connecting. |
| Final PDF cross-check | All three pages reread. The exact wording of the 13 Phase 1 source rows was checked against the corresponding PDF pages. |
| Working tree and production freeze | Local task-3 remains uncommitted at its confirmed baseline; Task 2 branch and local main refs are unchanged. This work made no GitHub push, remote branch, pull request, live site/API change, Vercel/Render deployment, Atlas connection, production account change or deployment workflow trigger. |

No Phase 1 implementation requirement remains blocked in the isolated environment. Existing production invoice data, actual production deployment, and production migration were not inspected or executed under the assessment freeze. Do not infer that every production entry has adequate historical data from the local tests. No action from the user is required to review the local changes; any future production work requires a separate explicit instruction.

## File inventory

### Modified tracked files

- [API.md](API.md)
- [Backend/app.js](Backend/app.js)
- [Backend/connection.js](Backend/connection.js)
- [Backend/middleware/errors.js](Backend/middleware/errors.js)
- [Backend/models/organizer/Event.js](Backend/models/organizer/Event.js)
- [Backend/models/participant/Entry.js](Backend/models/participant/Entry.js)
- [Backend/models/participant/teams.js](Backend/models/participant/teams.js)
- [Backend/package.json](Backend/package.json)
- [Backend/routes/entryRoutes.js](Backend/routes/entryRoutes.js)
- [Backend/scripts/createAdmin.js](Backend/scripts/createAdmin.js)
- [Backend/scripts/seed.js](Backend/scripts/seed.js)
- [Backend/services/catalog.js](Backend/services/catalog.js)
- [Backend/services/entries.js](Backend/services/entries.js)
- [Backend/services/entryTransitions.js](Backend/services/entryTransitions.js)
- [Backend/services/eventWrites.js](Backend/services/eventWrites.js)
- [Backend/services/festivalWrites.js](Backend/services/festivalWrites.js)
- [Backend/tests/helpers/testDatabase.js](Backend/tests/helpers/testDatabase.js)
- [Frontend/src/AdminMenu.jsx](Frontend/src/AdminMenu.jsx)
- [Frontend/src/Entries.jsx](Frontend/src/Entries.jsx)
- [Frontend/src/EventDetails.jsx](Frontend/src/EventDetails.jsx)
- [Frontend/src/EventEditor.jsx](Frontend/src/EventEditor.jsx)
- [Frontend/src/Navbar.jsx](Frontend/src/Navbar.jsx)
- [Frontend/src/router.jsx](Frontend/src/router.jsx)
- [Frontend/tests/p38.test.jsx](Frontend/tests/p38.test.jsx)
- [Frontend/tests/router.test.jsx](Frontend/tests/router.test.jsx)

### New files

- [Backend/models/admin/Audit.js](Backend/models/admin/Audit.js)
- [Backend/models/admin/Operation.js](Backend/models/admin/Operation.js)
- [Backend/models/admin/Venue.js](Backend/models/admin/Venue.js)
- [Backend/routes/schedulingRoutes.js](Backend/routes/schedulingRoutes.js)
- [Backend/scripts/backfillInvoices.js](Backend/scripts/backfillInvoices.js)
- [Backend/services/audit.js](Backend/services/audit.js)
- [Backend/services/commitments.js](Backend/services/commitments.js)
- [Backend/services/invoices.js](Backend/services/invoices.js)
- [Backend/services/operations.js](Backend/services/operations.js)
- [Backend/services/scheduling.js](Backend/services/scheduling.js)
- [Backend/tests/browser/scheduling.mjs](Backend/tests/browser/scheduling.mjs)
- [Backend/tests/integration/scheduling.test.js](Backend/tests/integration/scheduling.test.js)
- [Backend/tests/unit/invoices.test.js](Backend/tests/unit/invoices.test.js)
- [Backend/utils/localDatabase.js](Backend/utils/localDatabase.js)
- [Frontend/src/Program.jsx](Frontend/src/Program.jsx)
- [Frontend/src/Schedule.jsx](Frontend/src/Schedule.jsx)
- [Frontend/src/SessionTime.jsx](Frontend/src/SessionTime.jsx)
- [Frontend/src/Venues.jsx](Frontend/src/Venues.jsx)
- [Frontend/src/useIdempotentWrite.js](Frontend/src/useIdempotentWrite.js)
- [TASK-3-PHASE-1.md](TASK-3-PHASE-1.md)
