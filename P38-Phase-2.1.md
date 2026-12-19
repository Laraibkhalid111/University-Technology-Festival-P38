# P38 Day 2 — local review

Source: CSC336 Task 2 P38 Interleaved phase 2, both pages. Numbers below follow paragraph order within each page. Checked means implemented in this phase, not deployed.

## Day 1 baseline

Clean main at inspection; work on local day2-phase-2-1. No project AGENTS.md found. DESIGN.md governs the existing React/Vite views. Express verifies trusted origin, signed cookie and stored session, then loads the current User for role checks. Administrator manages festival settings/clock; Organizer event writes filter by ownerId; Participant has profile and dashboard; Judge is a distinct role. User divisions A/B/C are immutable. Festival holds P38 clock minutes and revision. Event has immutable unique code, owner, Workshop/Competition format, publication and opening/closing minutes. Open includes opening but excludes closing. No Day 1 team, entry, invitation or notice models found. Vitest uses Supertest and Testing Library.

## Traceability

- [x] 2.1 · p1 ¶2: named open published competition teams; creator captain, five including captain, one membership per competition; code, accepted members, captain, pending invitations and status.
- [x] 2.1 · p1 ¶5, p2 ¶2: captain invites registered participants by email and revokes; recipient responds; no reserved place or duplicate pending invitation; preserve sent/received parties, times, team, event, outcomes; expire competing invitations on joining/forming.
- [x] 2.1 · p1 ¶5,7 and p2 ¶4–5: invitation/revocation to invitee, acceptance/refusal to current captain; dated notices, persistent reads and derived unread count; rejected/repeated changes roll back. Open, unlocked departures and captain transfer; festival-time checks.
- [x] 2.1 · p2 ¶3,5: status-based roster/captain locks and transactional expiration helpers. Tests call helpers directly; no entry or clock integration yet.
- [x] 2.1 · p2 ¶6: participant route, existing responsive menu, fresh snapshot on load and after success. Physical viewport/keyboard review outstanding.
- [ ] 2.2 · p1 ¶1,3,7: workshop individual and captain-only whole accepted team (3–5), one place each, open only, unique active entry per member/event, concurrent requests, four confirmations including closed events per person; reject over-limit when space exists, allow waiting when full without allowance cost.
- [ ] 2.2 · p1 ¶4,6 and p2 ¶1: eligible waiters first, no avoidable vacancy; submission division of entrant/captain A,C,B then exact waiting order including same minute; blocked claims retain position. Settle across open events by descending capacity then ascending textual code without displacement.
- [ ] 2.2 · p1 ¶6,8 and p2 ¶3: before close entrant, recorded captain or owner (reason required) withdraws; idempotent, only confirmed releases place/allowance. Active Waiting/Confirmed locks and expires invitations; unlock on withdrawal. New ID/no inherited priority on resubmission. Preserve ID, code, original captain/roster, submission and actual confirmation times, status through promotion.
- [ ] 2.2 · p2 ¶4–5: wire every crossed closing in clock order, expire invitations and waiting entries, unlock waiting teams, retain confirmations. One dated decision/promotion/withdrawal with reason/wait expiry notice per entrant; no rejected/repeated effects.
- [ ] 2.3 · p1 ¶1,4,8 and p2 ¶4,6: participant vacancies, queue, own status, request/wait/withdraw, confirmations, allowance, history and notices; owner-only organizer capacity, occupancy, vacancies, queue, ordered claims, rosters, status, all blockers and withdrawal. Verify refreshed outcomes, roles, direct links and mobile navigation throughout.
- [ ] 2.3 · p2 ¶7: only after separate authorization, matching HTTPS/main release, open workshop and competition, private URLs/commit and dedicated administrator, two organizer and participant access. Never commit credentials.

## Participant contract

All paths below are relative to /api/participant/teams. GET / returns actor, open competitions, own teams with pending invitations, sent, received, notices and unread. POST / takes {code,name}; POST /:teamId/invite takes {email}; POST /:teamId/transfer takes {member} (user ID); POST /:teamId/leave. POST /invitations/:id/accept, /decline or /revoke using the same invitation prefix. PATCH /notices/:id/read is recipient-scoped and idempotent.

Team uses a unique multikey (event,members) index; Invitation uses partial unique (team,recipient) for Pending; Notice uses unique (invitation,action,recipient). The festival revision serializes all team mutations with event/clock writes. Notice read is a single owner-filtered atomic update. No allocation or capacity mutation. Until 2.2, clock closure blocks actions but does not persist expiry automatically.
