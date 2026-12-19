# P38 Task 3 — Phase 3 implementation

## Scope and protected baseline

Local branch: `task-3`. Its uncommitted working tree builds on `65caf1092603be03c850929077c0978164ca0344`, which is also the unchanged `day2-phase-2-1` ref. No new implementation branch or commit was created. The Phase 1 and 2 files, including their uncommitted changes, were present before Phase 3 work. Fresh baseline: 520 backend and 167 frontend tests passed. Implementation and verification used disposable loopback MongoDB replica sets and a same-origin local React build.

[Phase 1](TASK-3-PHASE-1.md) | [Phase 2](TASK-3-PHASE-2.md) | [API contract](API.md) | [Final PDF traceability and verification](TASK-3-FINAL-VERIFICATION.md)

## Implementation

- [Judging service](Backend/services/judging.js) returns assigned competitions, session details, eligible teams, and only each caller's own drafts and submissions. It enforces final attendance and the submitted roster rules from [attendance](Backend/services/attendance.js), requires complete, whole 0–100 scores to submit, and fixes the judge set on first submission. A draft can be incomplete and never replaces the latest submitted evaluation. Assignments still use the existing schedule conflict, venue and allocation version checks.
- [Evaluation storage](Backend/models/organizer/Evaluation.js) uses private draft version 0 and append-only submitted versions numbered from 1 per event/judge/entry. Successful submission clears the working draft but retains every submitted version, author and festival minute. The unique compound index prevents duplicate versions.
- [Scoring](Backend/services/scoring.js) stores criterion sums in thirds. With sums D, E and I, the exact total is (45D + 20E + 35I) / 300. The integer numerator, execution sum, then original entry sequence determine order; consecutive ranks and two-decimal half-up strings are calculated server-side. No draft or superseded revision is used. Missing original sequence blocks publication; it is never inferred. A valid weighted numerator is a multiple of five, so two different valid totals are at least 5/300 points apart and cannot have the same two-decimal display. The rounding helper is tested with synthetic half-cent inputs separately from valid scoring inputs.
- [Publication and appeal services](Backend/services/results.js) atomically create version 1 and notify every qualified roster member. Public outputs intentionally expose only team name, rank and score, plus event and version metadata. Submitted roster members see their averages, rank, score and their team's appeal state. No private rosters, individual evaluations or financial records appear in public output.
- The appeal window is the half-open interval from first publication through first publication + 1,080 festival minutes, with the closing minute excluded. Only the recorded captain of a ranked team can file the single, written criterion challenge. An administrator may decide a timely appeal later; a stale review fails without recording a decision. Acceptance stores the certified average in the new snapshot, re-ranks all teams without altering judge scores, and retains previous certified adjustments. Rejection does not publish. The appellant and only members whose displayed score or rank changed receive the applicable notice.
- [Publication](Backend/models/organizer/Publication.js) adds a unique event/version index; [appeals](Backend/models/organizer/Appeal.js) add a unique event/entry index with one persisted ruling. Events gain the first-submission lock minute, and notice indexes distinguish publication and appeal effects. Existing audits remain intact; admin rulings add actor, festival time, before/after versions, criterion and score effects. The existing festival revision transaction serializes the affected operations and the shared operation receipt replays identical requests without duplicate effects.
- No transformation of existing valid Phase 1/2 data is required for the new collections or field. The existing initialization builds the new additive indexes. No production data was inspected or migrated. The earlier historical invoice backfill remains guarded as local-only. See the final verification report for approved-future-migration prerequisites.

## Local assessment fixtures

The [local runner](Backend/scripts/phaseThreePreview.js) creates an isolated demo competition with final attendance and a qualified team, a dedicated administrator, two organizers, three participant accounts and three distinct assigned judges. It verifies all nine actual sign-ins and positive/negative API permissions before announcing readiness. Credentials are generated per run and saved only in the local ignored private directory; no values are printed or placed in the documentation. Do not use real assessment accounts in this runner. See the delivery message for the private local file location.

- [Festival home](http://localhost:4175/) and [API health](http://localhost:4175/api/health)
- [Judge dashboard](http://localhost:4175/judge), [organizer publication](http://localhost:4175/organizer/events/DEMO/results), [admin appeals](http://localhost:4175/admin/appeals), [public results](http://localhost:4175/results)
- Preview check: sign in as each of the three local judges and score the demonstration team. Sign in as Preview Organizer A to publish. Sign in as Preview Captain to appeal, then as Preview Administrator to record a reasoned decision against the latest version. Check public versions and participant notices in independent browser sessions. The demo uses zero charge, while the full B03 scenario includes a nonzero simulated payment and verification.

## Verified results

- Backend: 541 passed. Frontend: 167 passed. Chromium: four journeys passed. No failures or skips in the final runs; the production frontend build passed locally. The [consolidated report](TASK-3-FINAL-VERIFICATION.md) records test IDs, database concurrency evidence and exact PDF wording.

## Outstanding

The assignment does not state fractional installment precision. The previous clarification remains unanswered; Phase 2 continues to accept and verify whole-rupee installments. No new constraint has been inferred for fractional amounts. A final commit does not exist, and production deployment, assessment-account changes, and private submission are awaiting separate authorization. Nothing was committed, pushed, merged, deployed or submitted; no production database, environment, assessment credential or workflow was changed by this work.

## Phase 3 files

### New

- [Backend/models/organizer/Appeal.js](Backend/models/organizer/Appeal.js)
- [Backend/models/organizer/Evaluation.js](Backend/models/organizer/Evaluation.js)
- [Backend/models/organizer/Publication.js](Backend/models/organizer/Publication.js)
- [Backend/routes/phaseThreeRoutes.js](Backend/routes/phaseThreeRoutes.js)
- [Backend/scripts/phaseThreePreview.js](Backend/scripts/phaseThreePreview.js)
- [Backend/services/judging.js](Backend/services/judging.js)
- [Backend/services/results.js](Backend/services/results.js)
- [Backend/services/scoring.js](Backend/services/scoring.js)
- [Backend/tests/browser/phaseThree.mjs](Backend/tests/browser/phaseThree.mjs)
- [Backend/tests/integration/phaseThree.test.js](Backend/tests/integration/phaseThree.test.js)
- [Backend/tests/unit/scoring.test.js](Backend/tests/unit/scoring.test.js)
- [Frontend/src/AppealReview.jsx](Frontend/src/AppealReview.jsx)
- [Frontend/src/CompetitionActions.jsx](Frontend/src/CompetitionActions.jsx)
- [Frontend/src/JudgeDashboard.jsx](Frontend/src/JudgeDashboard.jsx)
- [Frontend/src/Results.jsx](Frontend/src/Results.jsx)
- [TASK-3-PHASE-3.md](TASK-3-PHASE-3.md)
- [TASK-3-FINAL-VERIFICATION.md](TASK-3-FINAL-VERIFICATION.md)

### Modified

- [API.md](API.md)
- [DEPLOYMENT.md](DEPLOYMENT.md)
- [TASK-3-PHASE-1.md](TASK-3-PHASE-1.md) (cross-reference)
- [TASK-3-PHASE-2.md](TASK-3-PHASE-2.md) (cross-reference)
- [Backend/app.js](Backend/app.js)
- [Backend/models/organizer/Event.js](Backend/models/organizer/Event.js)
- [Backend/models/participant/teams.js](Backend/models/participant/teams.js)
- [Backend/services/scheduling.js](Backend/services/scheduling.js)
- [Backend/tests/browser/scheduling.mjs](Backend/tests/browser/scheduling.mjs) (wait for the filtered API result before asserting stale cards are gone; assertions unchanged)
- [Frontend/src/AdminDashboard.jsx](Frontend/src/AdminDashboard.jsx)
- [Frontend/src/AuthContext.jsx](Frontend/src/AuthContext.jsx)
- [Frontend/src/Entries.jsx](Frontend/src/Entries.jsx)
- [Frontend/src/EventEditor.jsx](Frontend/src/EventEditor.jsx)
- [Frontend/src/Home.jsx](Frontend/src/Home.jsx)
- [Frontend/src/router.jsx](Frontend/src/router.jsx)
- [Frontend/src/Schedule.jsx](Frontend/src/Schedule.jsx)
- [Frontend/src/SignIn.jsx](Frontend/src/SignIn.jsx)
