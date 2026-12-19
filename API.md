# HTTP contract and screen map

Proposed endpoints are relative to /api. Put named async Axios functions in Frontend/src/api.jsx using one configured instance. Return JSON, with message and optional field errors on failure. Use 201 for creation, 200 for reads and updates, 400 for invalid fields, 401 for unauthenticated requests, 403 for forbidden operations, 404 for missing or hidden records and 409 for conflicts. Present a useful reason without disclosing hidden data. Never mutate on rejection.

## Views

Use these headings literally. Text in the path column is a proposed browser route. Provide direct navigation and refresh for every view.

| Heading | Path | Data and actions |
|---|---|---|
| Home | / | GET /home returns festival title, three dates, profile ID P38, current festival time, published total and up to three linked deadlines. Include Browse Events, Register and Sign In. |
| Events | /events | GET /events with q, format, state, sort, page. Show result count, six per page, Clear Filters and empty state. Each linked result includes code, title, format, fee, closing time and state. |
| Event Details | /events/:code | GET /events/:code returns published code, title, description, format, capacity with entry unit, fee in PKR, opening and closing times, organizer name and current registration state. Link from both Home and Events. |
| Sign In | /sign-in | POST /auth/signin with email, password. Resolve role from server. |
| Register | /register | POST /auth/register with name, email, password, university, academic division A/B/C. |
| Participant Dashboard | /participant | GET /participant/dashboard returns clock and Open events with links. |
| My Profile | /participant/profile | GET /participant/profile shows personal details including email, role and academic division. PATCH only name and university. Save. |
| Organizer Dashboard | /organizer | GET /organizer/dashboard returns clock and owned counts by state including Draft and zeros. |
| Manage Events | /organizer/events | GET /organizer/events?q= searches owned title or code. Create Event, Save, Publish and Unpublish by code. |
| Admin Dashboard | /admin | GET /admin/dashboard returns clock, configuration, lock status, all account counts by role and festival-wide event counts by state including drafts. Include configuration controls and admin-only draft inspection. |
| Users | /admin/users | GET /admin/users?q=&role= searches name or email with role filter. Create User for Organizer or Judge only. |

## Additional calls

- GET /auth/me returns identity. POST /auth/signout ends access. Hydrate before rendering protected routes. Every menu includes Home and Events. After sign-in include the appropriate destinations and Sign Out. Judge sees name, email and role on Home via /auth/me and has no privileged tools. No extra judge view required.
- GET /organizer/events/:code reads own record. POST /organizer/events creates a draft with code, title, description, format, capacity, fee, openingTime, closingTime. PATCH /organizer/events/:code sends changed editable fields only. POST /organizer/events/:code/publish and /unpublish (same prefix) take no ownership fields.
- PUT /admin/festival sets title, firstDate and initial festival clock on creation. Later PATCH /admin/festival updates title or unlocked firstDate only. POST /admin/festival/advance-clock accepts a strictly later clock. GET /admin/events and GET /admin/events/:code allow admin inspection only. POST /admin/users accepts name, email, password, role.
- List responses include items and matching total before slicing. Return page and pageSize for catalog. Use code in URLs, keys and user-visible event identifiers. Never rely on MongoDB IDs in the browser.
- Label fields visibly with the stated names, including Name, Email, Password, University, Academic Division, Role, Festival Title, First Date, Initial Festival Clock, Festival Clock, Code, Title, Description, Format, Capacity, Entry Fee, Opening Time, Closing Time, State and Sort. Match actions exactly as specified in REQUIREMENTS.md page 3. Provide visible search labels, filter labels, navigation, validation reasons and loading/empty states. Keep entered values on failure. Prevent duplicate submits.

## CSC336 Task 3 — Phase 1

All paths below start with /api. Existing authentication, same-origin write protection and registration eligibility remain in force. Writes authenticated by browser session require X-Requested-With: XMLHttpRequest and a trusted Origin when present. Unauthenticated and unauthorized operations return 401 and 403 respectively. Validation errors are 400, missing records are 404, and state or concurrency conflicts are 409.

| Method and path | Access | Request | Successful response |
|---|---|---|---|
| GET /program | Public | None. The React day and venue filters operate on this single snapshot. | 200 {festival, items}. Festival contains the existing three days; each published item contains code, title, format, entryUnit, state, remainingPlaces and allocation. Unscheduled rows have allocation: null. |
| GET /events/:code | Public | Published event code | 200 {event, clockMinute, allocation, remainingPlaces}; existing event fields are unchanged. Draft/unknown code returns 404. |
| GET /admin/venues | Administrator | None | 200 {items: [{id, code, name, seats}]}. |
| POST /admin/venues | Administrator | JSON {code, name, seats} | 201 with the created venue. |
| PUT /admin/venues/:id | Administrator | Venue ID, JSON {code, name, seats} | 200 with the updated venue; existing allocations are preserved. |
| GET /organizer/events/:code/schedule | Owner Organizer | Event code | 200 {version, format, capacity, requiredSeats, allocation, judgeIds, days, venues, judges}. Judges are {id, name}; other organizers' events are not returned. |
| PUT /organizer/events/:code/schedule | Owner Organizer | JSON {version, allocation?, judgeIds?}; supply allocation, judges, or both. Allocation input: {venueId, day, start, end}. | 200 {version, format, capacity, requiredSeats, allocation, judgeIds}; judge-only requests preserve the slot. |
| GET /admin/allocation-audit | Administrator | Optional exact event and action query filters; one of each, combined with AND. | 200 {items}, newest first. Records contain event, code, action, actor, actorName, minute, before and after, plus the record ID. |
| GET /participant/entries | Participant | None | 200 with the existing actor, history, confirmations, events and remainingAllowance, plus scheduled, waiting and unscheduled. Scheduled entries include their allocation and are in time order. Confirmed records include their invoice where present. |
| POST /participant/events/:code/entries | Participant | {teamId?}; competition requires the captain to submit the accepted team. Workshops take no team ID. | 201 with the existing entry fields plus the invoice on a confirmation. A full event otherwise eligible accepts a waiting claim, even with an overlapping session. |
| POST /entries/:id/withdraw | Recorded participant or captain; Organizer for own event | {reason?}; required for organizers | 200 with the withdrawn entry. Schedule, window, roster and allowance constraints apply to any promoted claims. Participant responses can include the preserved invoice; organizer responses omit it. |
| GET /organizer/events/:code/entries | Owner Organizer | Event code | Existing 200 response with occupancy, vacancies, entries and claims. Financial invoice data is not part of this response. |
| PATCH /organizer/events/:code | Owner Organizer | Existing partially editable event fields | Existing 200 response. Before registration opens, an edit cannot make an existing allocation too small or turn it into a scheduled competition without three valid assignments. |
| PATCH /admin/festival | Administrator | Existing title and unlocked first date | Existing 200 response; an unlocked date edit cannot invalidate an existing session day. |
| GET /participant/teams | Participant | None | Existing 200 response. Allocation notices carry action (Allocated or Moved) and an allocationAudit reference along with the persisted event code and festival minute. Existing notice read operation is unchanged. |

Public allocation shape is {day, start, end, venue: {code, name}}; the organizer also gets venueId. Dates use YYYY-MM-DD; times use zero-padded HH:mm in Asia/Karachi. The interval is half-open: a session can start as another ends. Time endpoints must be within 09:00–18:00 on the hour or half hour, with start strictly before end. A scheduled competition must have three distinct Judge accounts. Venue code and name are nonblank; code uniqueness is case-sensitive; seats are positive whole numbers. A workshop needs capacity seats; a competition needs five times its advertised team capacity. A supplied allocation cannot be null. A valid unchanged submission does not emit a duplicate move.

### Versions, conflicts and operation receipts

- Version 0 is the initial unallocated state. Assignment changes and slot changes advance the version. On 409, details.code OBSOLETE_ALLOCATION includes current, with the current version and allocation. Refetch using GET and review before resubmitting. A new request with an obsolete version is rejected even when its requested slot is free.
- 409 with details.code SCHEDULE_CONFLICT includes conflicts: [{event, kinds}]; kinds can include venue, participant and judge. Other events' roster members, judges and private entry identifiers are not returned.
- The venue, schedule, entry submission and entry withdrawal writes accept an Idempotency-Key header: 1–128 letters, digits, dots, underscores, colons or hyphens. Use the same key and payload when retrying after an uncertain response. The original authenticated actor, operation and request must match to replay the saved result. Different reuse returns 409 with details.code TRANSACTION_ID_REUSED. Clients that omit the header receive existing validation and transactional safety but cannot replay the original result by transaction ID.
- The server takes the shared festival revision write before checking live allocations, entries and judges. The database reruns transient conflicts against fresh state. Allocation, promotion, confirmation, invoices, notices, audit and the operation receipt all commit or roll back together for the relevant request. Venue reduction and booking also contend on the venue document so an update spanning first festival setup cannot bypass checks.
- An invoice stores originalFee, confirmedMinute, openingMinute, closingMinute, discountPercent, charge and settled. It is written on the same entry as confirmation. Its value is independent of subsequent allocation changes. No payment or refund operation is available in Phase 1.

## CSC336 Task 3 — Phase 2

The following routes are additional to the Phase 1 contract. The existing same-origin write protection and authenticated role checks still apply. Request and response bodies are JSON. Validation failures are 400; unauthenticated 401; unauthorized 403; missing or undisclosed private resources 404; invalid persisted state, excessive refunds, reused references, or reused operation keys 409.

| Method and path | Access | Request and outcome |
|---|---|---|
| GET /participant/entries/:id/statement | Member of the submitted roster | Entry ID. Returns the original invoice, entry status, cancellation/eligibility when applicable, canPay, payments, installments, verifiedAmount, balance, balanceVoided, refundEntitlement, refundsPaid and refundDue. Remains available after withdrawal. |
| POST /participant/entries/:id/payments | Recorded individual entrant or captain | {reference, amount}. The amount must equal the current positive outstanding balance of a confirmed entry. Returns 201 with the statement and pending submission. One pending payment per entry. |
| GET /admin/payments | Administrator | Returns {items}, the persisted pending-payment queue. |
| PUT /admin/payments/:id/decision | Administrator | Payment ID, {decision: verify or reject, reason?}. Rejection requires a reason. A pending full-balance payment may be decided once. Returns the updated entry statement. |
| GET /admin/financial-history | Administrator | Exactly one of entry or reference. Returns the same statement with verified, rejected, pending and voided records. |
| POST /admin/entries/:id/refunds | Administrator | {amount} and a required distinct Idempotency-Key, recorded as the installment transaction ID. Amount must be positive and not exceed unpaid entitlement. Returns 201 with the updated statement. |
| GET /admin/financial-report | Administrator | Optional organizer ID and event code; when both are specified, both must match. Returns counts by entry status, verifiedReceipts, refundsPaid, refundsOutstanding, netCashRetained, and filter options. |
| GET /admin/audit | Administrator | Optional exact event and action filters. Items preserve committed actor, festival minute, before and after values. Automatic effects are attributed to System. |
| POST /admin/events/:code/cancel | Administrator | No input fields. Cancels a published event before attendance opens; returns code, cancellation minute, resulting allocationVersion as version, released entry count and released allocations/judges. |
| GET /organizer/events/:code/attendance | Event owner | Event code; returns state, canOpen and attendance with fixed roster, settlement, decisions and finalized team eligibility where applicable. |
| POST /organizer/events/:code/attendance/open | Event owner | Empty JSON body. Requires a scheduled event at or after its authoritative closing minute; freezes venue, session and confirmed roster. Returns attendance. |
| POST /organizer/events/:code/attendance/record | Event owner | {member, decision}, using the fixed member ID and Present or Absent. Present requires a fully settled entry. Returns attendance. |
| POST /organizer/events/:code/attendance/finalize | Event owner | Empty JSON body. Requires all decisions; afterward no edits are accepted. Returns attendance and eligibility for competition teams. |

Changed Phase 1 operations: withdrawal now voids outstanding balances and pending payments and calculates refund entitlement before releasing the entry. Organizer withdrawal responses still omit financial data. Public program/detail/catalog responses preserve canceled events with Canceled state; canceled events have no active allocation or remaining places. Canceling increments the existing allocation version, and scheduling refuses moves after attendance opens. Registration, invitations and queue settlement cannot activate canceled events.

References are stored trimmed and matched by a festival-wide case-insensitive normalized key, including after rejection/void. Verification records only one full receipt. Refund entitlement is 80% of the verified amount (half-up to the nearest rupee) for voluntary withdrawal, and 100% for organizer withdrawal or cancellation. Cancellation replaces prior entitlement, not prior money paid. Refund due is entitlement less recorded installments; net cash retained is verified receipts less refunds paid. Every Phase 2 mutation may replay a matching Idempotency-Key; the refund route requires one. Whole-rupee installments are supported; whether to accept fractional installments is unresolved in the supplied PDF and awaits clarification. All financial changes, cancellations, audit rows and effects run inside the same MongoDB transaction with the shared festival revision guard.

## CSC336 Task 3 — Phase 3

Routes use the existing /api prefix, HttpOnly sign-in cookie and same-origin write protection. A missing session returns 401, a wrong role returns 403, and unauthorized private resources and ownership-scoped events are generally concealed with 404. Malformed criteria, grades, reasons or versions return 400. Locked, incomplete, stale or previously decided states return 409. Player-facing roles use the existing capitalized role names.

| Method and path | Authorized access | Request and outcome |
|---|---|---|
| GET /judge/competitions | Judge, assigned events only | Returns {items} with title, event code, session, attendance/publication/assignment state, eligible teams, and exclusively the signed-in judge's own draft and submitted versions per team. No financial records or other judges' scores are included. |
| PUT /judge/competitions/:code/entries/:entry/draft | Assigned judge; finalized attendance and eligible team | Object containing any subset of design, execution, impact. Nonempty supplied values must be JSON integers 0 to 100. Replaces that judge's private draft, not a submission. Returns the author's draft (version 0). |
| POST /judge/competitions/:code/entries/:entry/evaluations | Assigned judge; finalized attendance and eligible team | Requires all three integer scores. Returns 201, author, festival minute, scores and next submitted version. The first successful submission fixes judge assignments. Submission consumes the author's working draft only. Publication blocks ordinary drafting and revisions. |
| GET /organizer/events/:code/results | Competition owner | Returns readiness, eligible and complete team counts, attendance status and current publication version. Individual evaluations and drafts are not exposed. |
| POST /organizer/events/:code/results | Competition owner | Empty JSON. Requires at least one eligible team and all three current assigned submissions for each eligible team. Returns 201 with the first publication, its festival minute and public ranking. Missing original sequence returns MISSING_SUBMISSION_ORDER with affected IDs. |
| GET /results | Public | Returns {items: [{code, title}]} for competitions with a publication. |
| GET /results/:code | Public | Optional positive integer version query; default is latest. Returns code, title, selected version/time, available versions and rows exposing only team name, rank and displayed score. Unpublished and missing versions return 404. |
| GET /participant/entries/:id/results | Submitted competition roster member | Returns qualification/reasons, current rank, displayed score and criterion averages, appeal history and ruling (if any), deadline, and whether the signed-in captain can appeal. Other participants may not read it. |
| POST /participant/entries/:id/appeal | Recorded captain of that ranked team | {criterion, grounds}. Criterion is design, execution or impact; written grounds are required. At most one per ranked entry/competition. Returns 201 and the appeal. First-publication minute is inclusive; first minute + 1080 is exclusive. Later versions do not reset it. |
| GET /admin/appeals | Administrator | Returns appeals and their individual current version, currently ranked teams and exact disputed average (disputedSum / 3). Includes decided appeals for history. |
| PUT /admin/appeals/:id/ruling | Administrator | {decision, reasons, version, certifiedScore?}. Use Accepted or Rejected; both require reasons. Acceptance requires a different whole certified score 0 to 100. Rejection does not take a certified score. Returns the recorded ruling. With STALE_REVIEW the response includes details.currentVersion; review again explicitly. One decision per appeal, including after the submission window. |

Scheduling keeps its existing allocation-version requirement. The organizer schedule response also exposes judgesLocked. Attempts to change the locked set return 409; a draft alone does not trigger the lock. The existing participant notices route includes publication and appeal notifications. The existing event/action-filtered administrator audit route includes appeal rulings and their before/after versions and effects.

### Ranking, versioning and consistency

For each criterion the server stores the sum of exactly three current submitted grades; a certified appeal value is stored as three times that value in the new publication. The weighted numerator is 45 times design sum + 20 times execution sum + 35 times impact sum; divide by 300 to get the score. Rank on exact integers: weighted numerator descending, execution sum descending, original entry sequence ascending. Display weighted cents using integer half-up rounding of numerator / 3. Each publication is a new immutable snapshot; accepting an appeal clones and re-ranks the latest snapshot so earlier certified adjustments survive. Rejection creates no snapshot. New appeal publications notify the appellant and roster members whose rank or two-decimal score changed.

All Phase 3 writes use the existing MongoDB festival revision transaction boundary and accept Idempotency-Key. An identical retry by the same actor replays its recorded outcome; reusing a key for different input/actor/operation is rejected. Publication, rule, audit, receipt and applicable notices commit or roll back together. A stale administrative review never consumes the appeal.
