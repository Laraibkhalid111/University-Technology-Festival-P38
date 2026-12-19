# P38 Phase 2.2 — registration engine

This updates the deferred backend items in [the Phase 2.1 checklist](P38-Phase-2.1.md). No deployment or UI changes.

| Task 2 source | Implemented backend behavior |
| --- | --- |
| Page 1 ¶1,3,7 | Open published events only. Individual workshop or current captain's whole 3–5 member team. One place per entry. Four confirmations per person including closed events; waiting uses none. Reject over-limit when vacant, wait when full. |
| Page 1 ¶4,6; page 2 ¶1 | Owner-only inspection, all blockers, global settlement on withdrawal and before new requests. Descending capacity then binary ascending code. A/C/B then festival revision. |
| Page 1 ¶6,8; page 2 ¶3 | Recorded entrant/captain or owner with reason. Both active statuses lock teams and expire invitations. Withdrawal unlocks, repeated withdrawal returns 409 without effects. New submissions get new IDs and sequence. Immutable original member IDs, captain, event, division, submission minute; separate confirmation minute. |
| Page 2 ¶4,5 | One notice per entry/action/member. Confirmed or Waiting is the initial decision; Promoted is one subsequent notice. Withdrawn includes owner reason. Expired uses actual closing minute. Process all crossed closings, expire invitations, unlock waiting teams, keep confirmations. |
| Page 2 ¶6,7 | Role checks and refreshed API snapshots implemented. Participant and organizer UI, responsive/direct-link review and any separately authorized release remain outside this phase. |

## HTTP contract

Use existing session and trusted-origin headers. Times are festival epoch minutes. IDs are MongoDB ObjectId strings.

- GET /api/participant/entries — history, confirmations, remainingAllowance and published events with code, state, capacity, occupancy, vacancies, queueSize and latest personal status.
- POST /api/participant/events/:code/entries — {} for workshops or {teamId} for competitions. Returns 201 and the entry; never accepts client-selected roster, priority or status.
- GET /api/organizer/events/:code/entries — owner only; totals, entries and ordered waiting claims with blockers (member IDs and names).
- POST /api/entries/:id/withdraw — {} for recorded participant/captain; {reason} required for owner. Returns the withdrawn entry.
- Existing participant teams overview and notice read endpoint include entry notices. Existing administrator clock endpoint applies closings in the same transaction as the advance.

## Consistency and review notes

Each write first increments the singleton festival revision in a retryable transaction. Only committed submissions retain their revision as queue sequence. A partial unique multikey index covers active event/member pairs. Occupancy and individual usage derive from confirmed entries rather than independently maintained counters. Settlement updates both in memory after each promotion. Promotions only consume allowance, so no skipped blocked claim can become eligible later in the same pass.

Tests use temporary replica sets. A persistent database initialized with the local Phase 2.1-only non-partial invitation notice index would need index reconciliation before reuse; no persistent database was migrated. The new notice indexes apply separately to invitation and entry records. History stores IDs; displayed participant names come from current profiles.

See [registration integration tests](Backend/tests/integration/entries.test.js) for concurrent requests, injected failure rollback, priority and clock scenarios.
