# Acceptance matrix

Run unit and integration tests with an isolated replica set and browser tests with fresh contexts. Restore the RELEASE.md fixture independently per scenario. Use real API calls including direct requests bypassing React. For every denial assert a visible reason, unchanged persisted records and counts after refresh. Never run mutating tests on the live submission.

| ID | PDF page | Check and expected outcome |
|---|---|---|
| T01 | 1,3 | Visit each API.md path directly, refresh and compare all 11 exact headings, labels and required actions to the source. Every menu includes Home and Events. Check role links, Sign Out, keyboard, desktop and narrow mobile action flows. |
| T02 | 1,3 | Home shows title, three dates, P38, clock, total 7, all three navigation actions and D1/A10/A2. Both entry paths open full matching details with organizer name and state. Test fewer than three deadlines and zero. |
| T03 | 1,3 | Register with each A/B/C. Missing required data or D fails. Forged privileged role cannot create privilege. Sign in by email/password for each role. Bad password fails. Cross-role case/space duplicate and parallel registrations yield one account only. |
| T04 | 1,3 | Participant sees A10 and A2 only. Profile Save persists name and university. Reject changes to email, password, division, role or another account. |
| T05 | 1,2 | Compare both organizers' state counts to fixture. Find own draft by code and title. No unrelated records. Complete Create Event, Save, Publish, Unpublish. Check count changes. |
| T06 | 1,3 | Admin sees exact role totals and 2 Draft, 2 Open, 2 Closed, 3 Upcoming. Create User for organizer and judge. Reject other roles. Combine trimmed mixed-case name/email search with role. Judge sees identity and cannot access privileged views or APIs. |
| T07 | 1–3 | Anonymous, wrong-role and other-owner reads/writes denied. Only owner and admin can inspect drafts privately. Admin cannot edit others' events. Public details hide drafts. Sign out then use Back, reload and replay former session. All restricted access ends. |
| T08 | 2 | Test month/year/leap-day rollover, invalid calendar input, minute precision and foreign browser timezone. Clock stays fixed through wait and restart. Reject equal, earlier and non-admin advances. All dashboards show stored time. |
| T09 | 2 | Before publication allow valid date edit, reject one invalidating a draft. First successful Publish locks dates even after every event is unpublished and server restarts. Failed first publication leaves dates unlocked. Title remains configurable. |
| T10 | 2 | Accept uppercase letters and digits. Reject blank, lowercase, spaces, punctuation, duplicate or changed code. Reject blank title/description, missing fields and unsupported format. Confirm draft creation and server-derived ownership. |
| T11 | 2 | Accept capacity 1/22 and fee 0/7000. Reject capacity 0/23, fee -1/7001, fractions, blanks and nonnumeric values. Check attendee/team units. |
| T12 | 2 | Opening equal to or later than closing fails. Closing May 19 23:59 succeeds, May 20 00:00 or later fails. Reschedule a past draft to future and publish. |
| T13 | 2 | Publish and Unpublish succeed one minute before opening. At opening and later reject both transitions. For Open and Closed published records permit title/description only. Verify every other field is protected. |
| T14 | 2 | At May 10 11:59 B1 Open, A2 Upcoming. At 12:00 B1 Closed, A2 Open. At 12:01 D1 Open. Jump to May 15 and verify all but F1 Closed across lists, details, deadlines and dashboards after refresh. |
| T15 | 2 | On clean data publish same-owner Workshops [10:00,12:00) and [11:00,13:00) on a future day. Reject [11:59,12:01), accept [12:00,14:00). Allow a different owner and Competition during saturation. Unpublish to free a slot immediately. |
| T16 | 2 | Test a spanning interval against two disjoint windows. Accept. Reject a published timing edit or Competition-to-Workshop change producing three simultaneous windows. Exclude edited self. Race two publishes with one slot left. Exactly one succeeds. Verify rollback and counts. |
| T17 | 1,3 | Assert fixture default order, 7 matching, 6 on page one and F1 on page two. Verify each required result field. Search "  LaB  " plus Workshop and Open yields A10 and A2. Code-only public search does not match titles. Literal punctuation cannot act as regex. |
| T18 | 3 | Test fee and closing ascending and descending with no state grouping. Fee descending starts B1,F1,C1,D1. Closing ascending starts C1,B1,D1. A10 precedes A2 on ties in either direction. Each control change resets page one. Clear Filters restores full default. Zero matches shows count 0 and empty state. |
| T19 | 3 | Complete each RELEASE.md gate, including private submission and exact deployed revision. Distinguish pending human submission from test success. |
