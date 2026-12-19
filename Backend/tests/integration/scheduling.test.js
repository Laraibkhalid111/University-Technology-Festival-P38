import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { createApp } from "../../app.js";
import Festival from "../../models/admin/Festival.js";
import Audit from "../../models/admin/Audit.js";
import Operation from "../../models/admin/Operation.js";
import Venue from "../../models/admin/Venue.js";
import Event from "../../models/organizer/Event.js";
import Entry from "../../models/participant/Entry.js";
import { Notice, Team } from "../../models/participant/teams.js";
import { recordAudit } from "../../services/audit.js";
import { withFestivalTransaction } from "../../services/festivalWrites.js";
import { backfillInvoices } from "../../services/invoices.js";
import { parseFestivalDateTime } from "../../utils/clock.js";
import { connectTestDatabase, disconnectTestDatabase } from "../helpers/testDatabase.js";
import { signedInAs, browser } from "../helpers/accounts.js";
import { testConfig } from "../helpers/testConfig.js";

const app = createApp({ config: testConfig });
const people = {};
const judges = [];
const now = parseFestivalDateTime("2027-05-01T09:00");
const day = "2027-05-10";
const roomList = "/api/admin/venues";
const auditPath = "/api/admin/allocation-audit";
const path = code => "/api/organizer/events/" + code + "/schedule";
const client = name => people[name].client;
const actor = name => people[name].user._id;

beforeAll(async () => {
  await connectTestDatabase();
  for (const [name, role] of Object.entries({ admin: "Administrator", a: "Organizer", b: "Organizer",
    p: "Participant", q: "Participant", r: "Participant", s: "Participant", t: "Participant" })) {
    people[name] = await signedInAs(app, role, { name, email: name + "@example.com" });
  }
  for (let i = 0; i < 6; i++) {
    const { user } = await signedInAs(app, "Judge", { name: "Judge " + i, email: "judge" + i + "@example.com" });
    judges.push(user.id);
  }
});
afterAll(disconnectTestDatabase);
beforeEach(async () => {
  for (const model of [Festival, Event, Entry, Venue, Audit, Operation, Notice, Team]) await model.deleteMany({});
  await Festival.create({ title: "P38", firstDate: day, datesLocked: true, clockMinute: now });
});

function event(code, owner = "a", overrides = {}) {
  return Event.create({ code, ownerId: actor(owner), title: code, description: code,
    format: "Workshop", capacity: 1, fee: 10, published: true,
    openingMinute: now, closingMinute: now + 60, ...overrides });
}
async function venue(code, seats = 100) {
  return (await client("admin").post(roomList).send({ code, name: "Room " + code, seats }).expect(201)).body;
}
function slot(venueId, start = "09:00", end = "10:00", date = day) {
  return { venueId, day: date, start, end };
}
function book(owner, code, allocation, { version = 0, judgeIds, key = randomUUID() } = {}) {
  return client(owner).put(path(code)).set("Idempotency-Key", key).send({ allocation, version, judgeIds });
}
function enter(person, code, teamId, key = randomUUID()) {
  return client(person).post("/api/participant/events/" + code + "/entries").set("Idempotency-Key", key).send({ teamId });
}
function withdraw(person, entryId) {
  return client(person).post("/api/entries/" + entryId + "/withdraw").set("Idempotency-Key", randomUUID()).send({});
}
async function team(competition, members) {
  return Team.create({ event: competition._id, code: competition.code, name: "Private roster",
    captain: actor(members[0]), members: members.map(actor) });
}
const outcomes = async (...requests) => (await Promise.all(requests)).map(result => result.status).sort();

it("S01 validates unique case-sensitive venue codes, required fields, seats and permissions", async () => {
  await venue("Lab", 12);
  await venue("lab", 14);
  await client("admin").post(roomList).send({ code: "Lab", name: "Other", seats: 20 }).expect(409);
  for (const input of [{}, { code: "X", seats: 2 }, { code: "X", name: "X" },
    ...[0, -1, 1.5, "2"].map(seats => ({ code: "X", name: "X", seats }))]) {
    await client("admin").post(roomList).send(input).expect(400);
  }
  for (const role of ["a", "p"]) {
    await client(role).get(roomList).expect(403);
    await client(role).post(roomList).send({ code: "X", name: "X", seats: 1 }).expect(403);
  }
  expect((await client("admin").get(roomList)).body.items).toHaveLength(2);
});

it("S02 protects advertised workshop and team capacity, even before anyone registers", async () => {
  const small = await venue("S", 3);
  const roomy = await venue("R", 14);
  const full = await venue("F", 20);
  await event("WORK", "a", { capacity: 4 });
  await event("TEAM", "a", { format: "Competition", capacity: 3 });
  await book("a", "WORK", slot(small.id)).expect(409);
  await book("a", "WORK", slot(roomy.id)).expect(200);
  await book("a", "TEAM", slot(roomy.id, "10:00", "11:00"), { judgeIds: judges.slice(0, 3) }).expect(409);
  await book("a", "TEAM", slot(full.id), { judgeIds: judges.slice(0, 3) }).expect(200);
  await client("admin").put(roomList + "/" + full.id).send({ code: "F", name: "Room F", seats: 15 }).expect(200);
  await client("admin").put(roomList + "/" + full.id).send({ code: "F", name: "Room F", seats: 14 }).expect(409);
  expect((await Venue.findById(full.id)).seats).toBe(15);
});

it("S03 serializes a capacity reduction against the reservation that needs those seats", async () => {
  const hall = await venue("H", 10);
  await event("A", "a", { capacity: 8 });
  expect(await outcomes(book("a", "A", slot(hall.id)),
    client("admin").put(roomList + "/" + hall.id).send({ code: "H", name: "Hall", seats: 5 }))).toEqual([200, 409]);
  const allocated = Boolean((await Event.findOne({ code: "A" })).allocation);
  expect((await Venue.findById(hall.id)).seats).toBe(allocated ? 10 : 5);
});

it("S04 validates role, ownership, festival date, PKT endpoints, half hours and positive duration", async () => {
  const room = await venue("H");
  await event("A");
  await browser(app).put(path("A")).send({ version: 0, allocation: slot(room.id) }).expect(401);
  await book("p", "A", slot(room.id)).expect(403);
  await book("b", "A", slot(room.id)).expect(404);
  await book("a", "A", slot(room.id, "09:00", "10:00", "2027-05-13")).expect(400);
  for (const [start, end] of [["08:30","09:30"], ["17:30","18:30"], ["09:15","10:00"],
    ["09:00","10:15"], ["09:00","09:00"], ["10:00","09:00"], ["9:00","10:00"], ["09:00+05:00","10:00"]]) {
    await book("a", "A", slot(room.id, start, end)).expect(400);
  }
  expect(await Audit.countDocuments()).toBe(0);
  expect(await Notice.countDocuments()).toBe(0);
  const initial = (await book("a", "A", slot(room.id, "09:00", "09:30")).expect(200)).body;
  expect(initial).toMatchObject({ version: 1, allocation: { start: "09:00", end: "09:30" } });
  await book("a", "A", slot(room.id, "17:30", "18:00", "2027-05-12"), { version: 1 }).expect(200);
  await client("a").put(path("A")).send({ version: 2, allocation: null }).expect(400);
  expect((await client("a").get(path("A")).expect(200)).body).toMatchObject({
    version: 2, allocation: { start: "17:30", end: "18:00", day: "2027-05-12" },
  });
});

it("S05 rejects partial, coincident and containment overlaps but allows adjacency and independent venues", async () => {
  const one = await venue("A"), two = await venue("B");
  await event("FIRST");
  await event("OTHER", "b");
  await event("NEXT", "b");
  await book("a", "FIRST", slot(one.id, "10:00", "11:00")).expect(200);
  for (const [start, end] of [["09:30", "10:30"], ["10:00", "11:00"],
    ["09:00", "12:00"], ["10:30", "11:00"]]) {
    const response = await book("b", "OTHER", slot(one.id, start, end)).expect(409);
    expect(response.body.details.conflicts).toEqual([{ event: "FIRST", kinds: ["venue"] }]);
  }
  await book("b", "OTHER", slot(two.id, "10:00", "11:00")).expect(200);
  await book("b", "NEXT", slot(one.id, "11:00", "11:30")).expect(200);
});

it("S06 checks every confirmed teammate and returns no identifiers from another organizer's roster", async () => {
  const one = await venue("A"), two = await venue("B");
  const competition = await event("TEAM", "b", { format: "Competition" });
  await event("WORK");
  const roster = await team(competition, ["p", "q", "r"]);
  await enter("p", "TEAM", roster.id).expect(201);
  await book("b", "TEAM", slot(one.id), { judgeIds: judges.slice(0, 3) }).expect(200);
  await enter("q", "WORK").expect(201);
  const clash = await book("a", "WORK", slot(two.id)).expect(409);
  expect(clash.body.details).toEqual({ code: "SCHEDULE_CONFLICT", conflicts: [{ event: "TEAM", kinds: ["participant"] }] });
  expect(clash.text).not.toContain(roster.id);
  expect(clash.text).not.toContain(String(actor("q")));
  expect(clash.text).not.toContain("Private roster");
  expect((await client("a").get(path("WORK"))).body.allocation).toBeNull();
});

it("S07 validates three distinct judge role accounts for allocations, preassignment and moves", async () => {
  const one = await venue("A"), two = await venue("B");
  await event("T", "a", { format: "Competition" });
  await event("U", "b", { format: "Competition" });
  await book("a", "T", slot(one.id)).expect(409);
  await book("a", "T", slot(one.id), { judgeIds: [judges[0], judges[0], judges[1]] }).expect(400);
  await book("a", "T", slot(one.id), { judgeIds: [judges[0], judges[1], String(actor("p"))] }).expect(400);
  await client("a").put(path("T")).send({ version: 0, judgeIds: judges.slice(0, 3) }).expect(200);
  await book("a", "T", slot(one.id), { version: 1 }).expect(200);
  await book("b", "U", slot(two.id, "10:00", "11:00"), { judgeIds: judges.slice(1, 4) }).expect(200);
  const conflict = await book("b", "U", slot(two.id), { version: 1 }).expect(409);
  expect(conflict.body.details.conflicts).toEqual([{ event: "T", kinds: ["judge"] }]);
  expect((await client("b").get(path("U"))).body.allocation.start).toBe("10:00");
  await client("b").put(path("U")).send({ version: 1, judgeIds: [judges[0]] }).expect(409);
});

it("S08 permits exactly one incompatible concurrent venue reservation", async () => {
  const room = await venue("A");
  await event("A"); await event("B", "b");
  expect(await outcomes(book("a", "A", slot(room.id)), book("b", "B", slot(room.id)))).toEqual([200, 409]);
  expect(await Event.countDocuments({ allocation: { $exists: true } })).toBe(1);
  expect(await Audit.countDocuments({ action: "Allocated" })).toBe(1);
});

it("S09 serializes overlapping confirmations for one participant across different venues", async () => {
  const one = await venue("A"), two = await venue("B");
  await event("A"); await event("B", "b");
  await book("a", "A", slot(one.id)).expect(200);
  await book("b", "B", slot(two.id)).expect(200);
  expect(await outcomes(enter("p", "A"), enter("p", "B"))).toEqual([201, 409]);
  expect(await Entry.countDocuments({ status: "Confirmed", invoice: { $exists: true } })).toBe(1);
});

it("S10 serializes concurrent reservations sharing judges despite different venues", async () => {
  const one = await venue("A"), two = await venue("B");
  await event("T", "a", { format: "Competition" });
  await event("U", "b", { format: "Competition" });
  expect(await outcomes(book("a", "T", slot(one.id), { judgeIds: judges.slice(0, 3) }),
    book("b", "U", slot(two.id), { judgeIds: judges.slice(1, 4) }))).toEqual([200, 409]);
  expect(await Event.countDocuments({ allocation: { $exists: true } })).toBe(1);
});

it("S11 concurrent moves reject stale versions even for free slots and preserve the winning result", async () => {
  const room = await venue("A");
  await event("A");
  await enter("p", "A").expect(201);
  await book("a", "A", slot(room.id)).expect(200);
  expect(await outcomes(book("a", "A", slot(room.id, "10:00", "11:00"), { version: 1 }),
    book("a", "A", slot(room.id, "12:00", "13:00"), { version: 1 }))).toEqual([200, 409]);
  const rejected = (await book("a", "A", slot(room.id, "15:00", "16:00"), { version: 1 }).expect(409)).body;
  const current = (await client("a").get(path("A")).expect(200)).body;
  expect(rejected.details).toMatchObject({ code: "OBSOLETE_ALLOCATION", current: { version: 2, allocation: current.allocation } });
  expect((await Notice.find({ allocationAudit: { $exists: true } })).map(notice => notice.action)).toEqual(["Allocated", "Moved"]);
  expect(await Audit.countDocuments()).toBe(2);
});

it("S12 retries lost responses without repeating effects and rejects transaction ID reuse", async () => {
  const room = await venue("A");
  await event("A", "a", { capacity: 2 });
  const entryKey = randomUUID(), allocationKey = randomUUID();
  const first = (await enter("p", "A", undefined, entryKey).expect(201)).body;
  expect((await enter("p", "A", undefined, entryKey).expect(201)).body).toEqual(first);
  await enter("q", "A", undefined, entryKey).expect(409);
  const allocated = (await book("a", "A", slot(room.id), { key: allocationKey }).expect(200)).body;
  const later = (await book("a", "A", slot(room.id, "10:00", "11:00"), { version: 1 }).expect(200)).body;
  expect(later.version).toBe(2);
  expect((await book("a", "A", slot(room.id), { key: allocationKey }).expect(200)).body).toEqual(allocated);
  expect((await book("a", "A", slot(room.id, "15:00", "16:00"), { key: allocationKey }).expect(409)).body.details.code)
    .toBe("TRANSACTION_ID_REUSED");
  expect(await Entry.countDocuments()).toBe(1);
  expect(await Audit.countDocuments()).toBe(2);
  expect(await Notice.countDocuments({ recipient: actor("p") })).toBe(3);
  expect(await Operation.countDocuments()).toBe(3);
});

it("S13 permits conflicted claims in full queues, skips them on withdrawal, then promotes after a move", async () => {
  const one = await venue("A"), two = await venue("B");
  await event("A");
  await event("B", "b");
  await book("a", "A", slot(one.id)).expect(200);
  await book("b", "B", slot(two.id)).expect(200);
  await enter("p", "A").expect(201);
  await enter("p", "B").expect(409);
  const holder = (await enter("q", "B").expect(201)).body;
  const waiting = (await enter("p", "B").expect(201)).body;
  expect(waiting.status).toBe("Waiting");
  expect(waiting.invoice).toBeUndefined();
  await withdraw("q", holder._id).expect(200);
  expect((await Entry.findById(waiting._id)).status).toBe("Waiting");
  await client("admin").post("/api/admin/festival/advance-clock").send({ clock: "2027-05-01T09:30" }).expect(200);
  await book("a", "A", slot(one.id, "10:00", "11:00"), { version: 1 }).expect(200);
  const promotion = await Entry.findById(waiting._id);
  expect(promotion).toMatchObject({ status: "Confirmed", sequence: waiting.sequence,
    invoice: { confirmedMinute: now + 30, discountPercent: 0, charge: 10, settled: false } });
  expect(await Notice.countDocuments({ action: "Promoted", entry: waiting._id })).toBe(1);
});

it("S14 rejects a new team if just one member conflicts, without confirming any member", async () => {
  const one = await venue("A"), two = await venue("B");
  await event("WORK");
  const competition = await event("TEAM", "b", { format: "Competition" });
  const roster = await team(competition, ["p", "q", "r"]);
  await book("a", "WORK", slot(one.id)).expect(200);
  await book("b", "TEAM", slot(two.id), { judgeIds: judges.slice(0, 3) }).expect(200);
  await enter("r", "WORK").expect(201);
  await enter("p", "TEAM", roster.id).expect(409);
  expect(await Entry.countDocuments({ event: competition._id })).toBe(0);
  expect((await Team.findById(roster._id)).status).toBe("Unregistered");
});

it("S15 returns public program availability and participant groups in chronological order", async () => {
  const one = await venue("A"), two = await venue("B");
  await event("LATER", "a", { capacity: 2 });
  await event("EARLY");
  await event("UNSCHEDULED");
  await event("WAITING");
  await event("DRAFT", "a", { published: false });
  await book("a", "LATER", slot(one.id, "10:00", "11:00")).expect(200);
  await book("a", "EARLY", slot(two.id, "09:00", "10:00")).expect(200);
  await enter("p", "LATER").expect(201);
  await enter("p", "EARLY").expect(201);
  await enter("p", "UNSCHEDULED").expect(201);
  await enter("q", "WAITING").expect(201);
  await enter("p", "WAITING").expect(201);
  const pub = (await browser(app).get("/api/program").expect(200)).body;
  expect(pub.festival.days).toEqual([day, "2027-05-11", "2027-05-12"]);
  expect(pub.items.find(item => item.code === "DRAFT")).toBeUndefined();
  expect(pub.items.find(item => item.code === "LATER")).toMatchObject({ remainingPlaces: 1, allocation: { venue: { code: "A" } } });
  expect((await browser(app).get("/api/events/UNSCHEDULED").expect(200)).body).toMatchObject({ allocation: null, remainingPlaces: 0 });
  const mine = (await client("p").get("/api/participant/entries").expect(200)).body;
  expect(mine.scheduled.map(item => item.code)).toEqual(["EARLY", "LATER"]);
  expect(mine.waiting.map(item => item.code)).toEqual(["WAITING"]);
  expect(mine.unscheduled.map(item => item.code)).toEqual(["UNSCHEDULED"]);
});

it("S16 issues notices only to confirmed participants and audits moves with actor, time and snapshots", async () => {
  const one = await venue("A"), two = await venue("B");
  await event("A");
  const initial = (await enter("p", "A").expect(201)).body;
  await enter("q", "A").expect(201);
  await book("a", "A", slot(one.id)).expect(200);
  await client("admin").post("/api/admin/festival/advance-clock").send({ clock: "2027-05-01T09:05" }).expect(200);
  await book("a", "A", slot(two.id), { version: 1 }).expect(200);
  const notices = await Notice.find({ allocationAudit: { $exists: true } }).lean();
  expect(notices.map(n => n.recipient.toString())).toEqual([String(actor("p")), String(actor("p"))]);
  expect(notices.map(n => n.action)).toEqual(["Allocated", "Moved"]);
  expect((await Entry.findById(initial._id)).invoice.toObject()).toEqual(initial.invoice);
  await client("a").get(auditPath).expect(403);
  const rows = (await client("admin").get(auditPath + "?event=A&action=Moved").expect(200)).body.items;
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ code: "A", action: "Moved", actor: String(actor("a")), actorName: "a", minute: now + 5,
    before: { version: 1, allocation: { venue: { code: "A" } } },
    after: { version: 2, allocation: { venue: { code: "B" } } } });
  expect((await client("admin").get(auditPath + "?event=B&action=Moved")).body.items).toHaveLength(0);
});

it("S17 formats a genuine system-originated audit action without assigning a human", async () => {
  const affected = await event("A");
  await withFestivalTransaction((festival, session) => recordAudit({
    event: affected, action: "Test automated audit writer", minute: festival.clockMinute,
    before: null, after: { version: 1 },
  }, session));
  const row = (await client("admin").get(auditPath).expect(200)).body.items[0];
  expect(row).toMatchObject({ actor: null, actorName: "System", minute: now });
});

it("S18 inspects, creates, and repeats invoice backfill without making up missing confirmation times", async () => {
  const work = await event("A", "a", { fee: 10, capacity: 2 });
  const old = await Entry.create({ event: work._id, code: work.code, members: [actor("p")],
    status: "Confirmed", division: "A", sequence: 1001, submittedMinute: now, confirmedMinute: now + 29 });
  const missing = await Entry.create({ event: work._id, code: work.code, members: [actor("q")],
    status: "Confirmed", division: "A", sequence: 1002, submittedMinute: now });
  expect(await backfillInvoices()).toMatchObject({ eligible: 1, created: 0, incomplete: [{ entryId: missing.id }] });
  expect((await Entry.findById(old.id)).invoice).toBeUndefined();
  expect(await backfillInvoices({ apply: true })).toMatchObject({ eligible: 1, created: 1 });
  expect(await backfillInvoices({ apply: true })).toMatchObject({ existing: 1, created: 0, incomplete: [{ entryId: missing.id }] });
  expect((await Entry.findById(old.id)).invoice).toMatchObject({
    originalFee: 10, charge: 9, confirmedMinute: now + 29, discountPercent: 15,
  });
  expect((await Entry.findById(missing.id)).confirmedMinute).toBeUndefined();
});

it.each([[29, 15, 9], [30, 0, 10], [31, 0, 10]])(
  "S19 creates an invoice using actual promotion minute %i, not submission time", async (offset, discountPercent, charge) => {
    await event("A");
    const first = (await enter("q", "A").expect(201)).body;
    const queued = (await enter("p", "A").expect(201)).body;
    await client("admin").post("/api/admin/festival/advance-clock")
      .send({ clock: "2027-05-01T09:" + offset }).expect(200);
    await withdraw("q", first._id).expect(200);
    expect((await Entry.findById(queued._id)).invoice).toMatchObject({ discountPercent, charge, confirmedMinute: now + offset });
  });

it("S20 settles zero-charge invoices immediately and returns one outcome on concurrent retries", async () => {
  await event("A", "a", { fee: 0 });
  const key = randomUUID();
  const results = await Promise.all([enter("p", "A", undefined, key), enter("p", "A", undefined, key)]);
  expect(results.map(result => result.status)).toEqual([201, 201]);
  expect(results[0].body).toEqual(results[1].body);
  expect(results[0].body.invoice).toMatchObject({ originalFee: 0, charge: 0, settled: true });
  expect(await Entry.countDocuments()).toBe(1);
});

it("S21 serializes first allocations for competitions sharing multiple confirmed members", async () => {
  const one = await venue("A"), two = await venue("B");
  const a = await event("A", "a", { format: "Competition" });
  const b = await event("B", "b", { format: "Competition" });
  await enter("p", "A", (await team(a, ["p", "q", "r"])).id).expect(201);
  await enter("p", "B", (await team(b, ["p", "q", "s"])).id).expect(201);
  const results = await Promise.all([
    book("a", "A", slot(one.id), { judgeIds: judges.slice(0, 3) }),
    book("b", "B", slot(two.id), { judgeIds: judges.slice(3) }),
  ]);
  expect(results.map(result => result.status).sort()).toEqual([200, 409]);
  expect(results.find(result => result.status === 409).body.details.conflicts[0].kinds).toEqual(["participant"]);
  expect(await Notice.countDocuments({ allocationAudit: { $exists: true } })).toBe(3);
});

it("S22 rejects a conflicting change of judges without touching an existing allocation", async () => {
  const one = await venue("A"), two = await venue("B");
  await event("T", "a", { format: "Competition" });
  await event("U", "b", { format: "Competition" });
  await book("a", "T", slot(one.id), { judgeIds: judges.slice(0, 3) }).expect(200);
  await book("b", "U", slot(two.id), { judgeIds: judges.slice(3) }).expect(200);
  const response = await client("b").put(path("U")).send({ version: 1, judgeIds: [judges[0], ...judges.slice(3, 5)] }).expect(409);
  expect(response.body.details.conflicts).toEqual([{ event: "T", kinds: ["judge"] }]);
  expect((await client("b").get(path("U"))).body).toMatchObject({
    version: 1, judgeIds: judges.slice(3).sort(), allocation: { venueId: two.id },
  });
  expect(await Audit.countDocuments()).toBe(2);
});

it("S23 replays a withdrawal without duplicating its promotion or reversing the original invoice", async () => {
  await event("A");
  const holder = (await enter("p", "A").expect(201)).body;
  const waiting = (await enter("q", "A").expect(201)).body;
  const key = randomUUID();
  const withdrawWithKey = () => client("p").post("/api/entries/" + holder._id + "/withdraw")
    .set("Idempotency-Key", key).send({});
  const results = await Promise.all([withdrawWithKey(), withdrawWithKey()]);
  expect(results.map(result => result.status)).toEqual([200, 200]);
  expect(results[0].body).toEqual(results[1].body);
  expect(results[0].body.invoice).toEqual(holder.invoice);
  expect(await Notice.countDocuments({ entry: waiting._id, action: "Promoted" })).toBe(1);
  expect(await Notice.countDocuments({ entry: holder._id, action: "Withdrawn" })).toBe(1);
});

it("S24 replays simultaneous venue creation before festival setup", async () => {
  await Festival.deleteMany({});
  const key = randomUUID();
  const create = () => client("admin").post(roomList).set("Idempotency-Key", key)
    .send({ code: "H", name: "Hall", seats: 20 });
  const results = await Promise.all([create(), create()]);
  expect(results.map(result => result.status)).toEqual([201, 201]);
  expect(results[0].body).toEqual(results[1].body);
  expect(await Venue.countDocuments()).toBe(1);
  expect(await Operation.countDocuments()).toBe(1);
});
