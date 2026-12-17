# Execution plan

1. Initialize both projects, environment templates, build/test scripts, Vite proxy, Express JSON error handling, database connection and readiness endpoint. Use a separate disposable transaction-capable MongoDB database for integration tests.
2. Implement schemas, indexes, session lifecycle and role middleware. Load records by owner and code for organizer calls. Test direct HTTP access before building dashboards.
3. Implement clock and write rules below. Add unit tests for boundaries and integration tests for rejected updates before exposing writes.
4. Implement shared read projections, catalog and dashboard endpoints. Build all eleven views and wire real requests. Refetch after successful changes and on refresh. Never cache restricted data across accounts.
5. Seed, test, build and follow RELEASE.md. Update PROGRESS.md with actual evidence.

## Time and consistency

Parse strict YYYY-MM-DDTHH:mm Pakistan local inputs in Asia/Karachi using a timezone-aware library. Reject malformed dates, seconds and normalization of impossible values. Convert to integer epoch minutes and render in Pakistan time everywhere regardless of browser location. Compute the first date boundary at local 00:00. Never use real time to determine festival state. No timer, reset or implicit clock updates. Use real time only for authentication and operational timestamps.

Reject creation before festival setup. Validate all events including drafts against opening < closing < first midnight. Reject invalidating festival edits. Lock dates permanently in the same transaction as first publication. Allow title changes after locking. Only Advance Clock changes an initialized clock. Strictly later values may skip multiple boundaries. Do not impose a seven-day cap on subsequent advances.

State function for one stored clock snapshot:

```js
if (!event.published) return "Draft"
if (clock < event.openingMinute) return "Upcoming"
if (clock < event.closingMinute) return "Open"
return "Closed"
```

## Atomic writes

Use MongoDB replica-set transactions. Serialize festival and event writes by updating the singleton revision as the first operation inside each transaction. Read current data after acquiring that write, pass the session to every operation, retry transient conflicts with fresh reads and throw on rejection to roll back everything. Do not silently fall back to unsafe writes. Initialize the singleton separately with a unique ID. Read clock and records in one consistent snapshot per response.

- Derive owner from authentication. Never accept owner, publication flags, computed state or changed code in edits. No administrator ownership override.
- Drafts may be rescheduled even after their old opening. Publish only a draft before its opening. Unpublish only a published event before opening, returning it to Draft and immediately freeing the slot. At or after opening, including Closed, restrict published edits to title and description. For earlier published edits validate the entire resulting record. The PDF places the before-opening condition on publication and unpublication. Do not invent an extra future-only constraint on draft schedules.
- For a proposed published Workshop, collect all other published Workshops of the same owner across the entire calendar, excluding its own code. Include the candidate exactly once. Emit (opening,+1) and (closing,-1) for every window. Sort by minute ascending then delta ascending so closes precede opens. Sweep from zero and reject if active exceeds two. This catches future conflicts and permits touching windows. Counting pairwise intersections alone would wrongly reject a long window overlapping two disjoint ones. Recheck edits including format changes. Competitions and drafts consume no slots.
- On error keep old fields, publication flag, lock and counts intact. Recalculate counts directly from records. Apply no optimistic changes that survive a failed request.

## Discovery

Normalize query with trim and case folding, then literal substring matching. Escape regex characters if using Mongo regex. Public search covers title only. Owner search covers title OR code. Account search covers name OR email. Combine applicable filters with AND.

Exclude drafts before public reads. Compute state first. Default order is Open, Closed, Upcoming then closing minute ascending then code ascending as text. Use simple binary string comparison for uppercase ASCII and digits (A10 before A2). Explicit fee or closing sort ascending or descending removes state grouping. Always break ties by code ascending. Count before slicing six records. Reset page to one on search, filter or sort change. Clear Filters resets every control, page and default order. Store controls in URL query for refresh. Ignore stale Axios responses.

Home deadlines use published closing > clock, including Upcoming. Sort by closing then code ascending and take three independently of catalog grouping. Count all published events including Closed. Derive participant Open events and every dashboard count from the same state helper.
