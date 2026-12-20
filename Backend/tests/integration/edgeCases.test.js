// P38 Task 3 edge cases that combine rules the per-phase suites test separately.
// Each test names the PDF page and sentence it exercises.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { createApp } from "../../app.js";
import Festival from "../../models/admin/Festival.js";
import Venue from "../../models/admin/Venue.js";
import Audit from "../../models/admin/Audit.js";
import Operation from "../../models/admin/Operation.js";
import Event from "../../models/organizer/Event.js";
import Evaluation from "../../models/organizer/Evaluation.js";
import Publication from "../../models/organizer/Publication.js";
import Appeal from "../../models/organizer/Appeal.js";
import Entry from "../../models/participant/Entry.js";
import Payment from "../../models/participant/Payment.js";
import Refund from "../../models/participant/Refund.js";
import { Invitation, Notice, Team } from "../../models/participant/teams.js";
import { connectTestDatabase, disconnectTestDatabase } from "../helpers/testDatabase.js";
import { signedInAs, browser } from "../helpers/accounts.js";
import { testConfig } from "../helpers/testConfig.js";
import { formatFestivalMinute, parseFestivalDateTime } from "../../utils/clock.js";

const app = createApp({ config: testConfig });
const people = {};
const now = parseFestivalDateTime("2027-05-01T09:00");
const day = "2027-05-10";
const client = name => people[name].client;
const user = name => people[name].user;
const judgeNames = ["j0", "j1", "j2"];
const judgeIds = () => judgeNames.map(name => user(name).id);
const auth = (request, key = randomUUID()) => request.set("Idempotency-Key", key);
const statuses = async (...requests) => (await Promise.all(requests)).map(r => r.status).sort();

beforeAll(async () => {
  await connectTestDatabase();
  const roles = { admin: "Administrator", owner: "Organizer", other: "Organizer",
    p: "Participant", q: "Participant", r: "Participant", s: "Participant", t: "Participant",
    j0: "Judge", j1: "Judge", j2: "Judge", j3: "Judge" };
  for (const [name, role] of Object.entries(roles)) people[name] = await signedInAs(app, role, { name, email: name + "@example.com" });
});
afterAll(disconnectTestDatabase);
beforeEach(async () => {
  for (const model of [Entry, Event, Festival, Venue, Audit, Operation, Payment, Refund, Notice, Invitation, Team,
    Evaluation, Publication, Appeal]) await model.deleteMany({});
  await Festival.create({ title: "P38", firstDate: day, datesLocked: true, clockMinute: now });
});

async function event(code, options = {}) {
  const { scheduled, start = "09:00", end = "10:00", seats = 100, owner = "owner", ...fields } = options;
  const venue = scheduled && await Venue.create({ code, name: code + " Hall", seats });
  return Event.create({ code, ownerId: user(owner)._id, title: code, description: code,
    format: "Workshop", fee: 1001, capacity: 2, published: true, openingMinute: now - 60, closingMinute: now + 60,
    ...(venue && { allocation: { venue: venue._id, day, start, end }, allocationVersion: 1 }),
    ...fields });
}
const team = (e, names) => Team.create({ event: e._id, code: e.code, name: "Roster " + names.join(""),
  captain: user(names[0])._id, members: names.map(name => user(name)._id) });
const enterRaw = (who, code, teamId, key) => auth(client(who).post("/api/participant/events/" + code + "/entries"), key)
  .send(teamId ? { teamId } : {});
const enter = async (who, code, teamId) => (await enterRaw(who, code, teamId).expect(201)).body;
const pay = (who, e, reference, amount = e.invoice?.charge, key) =>
  auth(client(who).post("/api/participant/entries/" + e._id + "/payments"), key).send({ reference, amount });
const decide = (id, decision = "verify", reason) =>
  auth(client("admin").put("/api/admin/payments/" + id + "/decision")).send({ decision, reason });
const statement = (who, e) => client(who).get("/api/participant/entries/" + e._id + "/statement");
const refund = (e, amount, key = randomUUID()) =>
  auth(client("admin").post("/api/admin/entries/" + e._id + "/refunds"), key).send({ amount });
const withdraw = (who, e) => auth(client(who).post("/api/entries/" + e._id + "/withdraw"))
  .send(who === "owner" ? { reason: "Organizer withdrawal" } : {});
const cancel = (code, key) => auth(client("admin").post("/api/admin/events/" + code + "/cancel"), key).send({});
const advanceTo = minute => client("admin").post("/api/admin/festival/advance-clock").send({ clock: formatFestivalMinute(minute) });
const attendance = (code, action, body = {}) =>
  auth(client("owner").post("/api/organizer/events/" + code + "/attendance/" + action)).send(body);
const schedule = (code, body, who = "owner", key) =>
  auth(client(who).put("/api/organizer/events/" + code + "/schedule"), key).send(body);
const slot = (venueId, start = "09:00", end = "10:00", date = day) => ({ venueId: String(venueId), day: date, start, end });
async function settled(who, e, reference) {
  const id = (await pay(who, e, reference).expect(201)).body.payments.find(p => p.status === "Pending")._id;
  return (await decide(id).expect(200)).body;
}

// ---------------------------------------------------------------- Page 1

it("X01 [p1 invoice] a promoted claim is invoiced at its own confirmation minute, not its submission minute", async () => {
  // Window [now-60, now+100): midpoint now+20. Confirmation strictly before it is discounted.
  await event("W", { capacity: 1, openingMinute: now - 60, closingMinute: now + 100 });
  const early = await enter("p", "W");
  expect(early.invoice).toMatchObject({ discountPercent: 15, charge: 851, confirmedMinute: now });
  const waiting = await enter("q", "W");
  expect(waiting.status).toBe("Waiting");
  expect(waiting.invoice).toBeUndefined();
  await advanceTo(now + 20).expect(200);
  await withdraw("p", early).expect(200);
  const promoted = (await statement("q", waiting).expect(200)).body;
  expect(promoted.status).toBe("Confirmed");
  expect(promoted.invoice).toMatchObject({ originalFee: 1001, discountPercent: 0, charge: 1001, confirmedMinute: now + 20 });
  expect((await Entry.findById(waiting._id)).submittedMinute).toBe(now);
  // The withdrawn entry keeps its single original invoice.
  expect((await statement("p", early).expect(200)).body.invoice).toMatchObject({ charge: 851, confirmedMinute: now });
});

it("X02 [p1 schedule] a scheduled event cannot revert to unscheduled through any payload", async () => {
  const e = await event("W", { scheduled: true });
  for (const body of [{ version: 1, allocation: null }, { version: 1 }, { version: 1, allocation: {} },
    { version: 1, allocation: { ...slot(e.allocation.venue), venueId: null } }]) {
    await schedule("W", body).expect(400);
  }
  const stored = await Event.findById(e._id);
  expect(stored.allocation.start).toBe("09:00");
  expect(stored.allocationVersion).toBe(1);
});

it("X03 [p1 conflicts] a rejected move names only the clashing event, keeps the program and sends nothing; adjacency succeeds", async () => {
  const a = await event("A", { scheduled: true });
  const b = await event("B", { scheduled: true, start: "11:00", end: "12:00", owner: "other" });
  const mine = await enter("p", "A");
  await enter("p", "B");
  const auditCount = await Audit.countDocuments();
  const refused = (await schedule("B", { version: 1, allocation: slot(b.allocation.venue, "09:30", "10:30") }, "other").expect(409)).body;
  expect(refused.details).toEqual({ code: "SCHEDULE_CONFLICT", conflicts: [{ event: "A", kinds: ["participant"] }] });
  const text = JSON.stringify(refused);
  for (const secret of [user("p").id, mine._id, String(a.allocation.venue)]) expect(text).not.toContain(secret);
  const stored = await Event.findById(b._id);
  expect(stored).toMatchObject({ allocationVersion: 1, allocation: { start: "11:00", end: "12:00" } });
  expect(await Audit.countDocuments()).toBe(auditCount);
  expect(await Notice.countDocuments({ code: "B", action: "Moved" })).toBe(0);
  // Back-to-back with A is allowed and notifies B's confirmed participant once.
  await schedule("B", { version: 1, allocation: slot(b.allocation.venue, "10:00", "11:00") }, "other").expect(200);
  expect(await Notice.countDocuments({ code: "B", action: "Moved", recipient: user("p")._id })).toBe(1);
});

it("X04 [p1 days] allocation is limited to the three festival days", async () => {
  const e = await event("W");
  const venue = await Venue.create({ code: "V", name: "V", seats: 10 });
  await schedule("W", { version: 0, allocation: slot(venue._id, "09:00", "10:00", "2027-05-09") }).expect(400);
  await schedule("W", { version: 0, allocation: slot(venue._id, "09:00", "10:00", "2027-05-13") }).expect(400);
  await schedule("W", { version: 0, allocation: slot(venue._id, "17:30", "18:00", "2027-05-12") }).expect(200);
  expect((await Event.findById(e._id)).allocation.day).toBe("2027-05-12");
});

it("X05 [p1 venue] capacity reductions ignore a canceled event's released allocation but protect live ones exactly", async () => {
  const comp = await event("C", { scheduled: true, seats: 20, format: "Competition", capacity: 4, judgeIds: judgeIds() });
  const venueId = String(comp.allocation.venue);
  const put = seats => client("admin").put("/api/admin/venues/" + venueId).send({ code: "C", name: "C Hall", seats });
  await put(19).expect(409);
  await put(20).expect(200);
  await cancel("C").expect(200);
  await put(1).expect(200);
});

it("X06 [p1 venue] raising an allocated event's capacity beyond its venue seats is refused", async () => {
  await event("W", { scheduled: true, seats: 3, openingMinute: now + 60, closingMinute: now + 120 });
  const patch = capacity => client("owner").patch("/api/organizer/events/W").send({ capacity });
  await patch(4).expect(409);
  await patch(3).expect(200);
  expect((await Event.findOne({ code: "W" })).capacity).toBe(3);
});

// ---------------------------------------------------------------- Page 2: cancellation

it("X07 [p2 cancel] cancellation lifts a time conflict and settles the skipped claim elsewhere, never admitting to the canceled event", async () => {
  await event("A", { scheduled: true, capacity: 1 });
  await event("B", { scheduled: true, capacity: 1, start: "09:30", end: "10:30" });
  await enter("p", "A");
  const queuedInA = await enter("r", "A");
  expect(queuedInA.status).toBe("Waiting");
  const holder = await enter("s", "B");
  const claim = await enter("p", "B");
  expect(claim.status).toBe("Waiting");
  await withdraw("s", holder).expect(200);
  expect((await Entry.findById(claim._id)).status).toBe("Waiting");
  await cancel("A").expect(200);
  expect((await Entry.findById(claim._id)).status).toBe("Confirmed");
  expect((await Entry.findById(queuedInA._id)).status).toBe("Withdrawn");
  expect(await Entry.countDocuments({ code: "A", status: "Confirmed" })).toBe(0);
  const mine = (await client("p").get("/api/participant/entries").expect(200)).body;
  expect(mine.scheduled.map(entry => entry.code)).toEqual(["B"]);
  expect(mine.unscheduled).toEqual([]);
  const program = (await browser(app).get("/api/program").expect(200)).body.items;
  expect(program.find(item => item.code === "A")).toMatchObject({ state: "Canceled", allocation: null, remainingPlaces: 0,
    cancellation: { minute: now } });
});

it("X08 [p2 cancel] an event canceled after registration closes stays canceled: no scheduling, attendance, edits or payments", async () => {
  await event("W", { scheduled: true });
  const e = await enter("p", "W");
  await advanceTo(now + 60).expect(200);
  await cancel("W").expect(200);
  await attendance("W", "open").expect(409);
  const version = (await Event.findOne({ code: "W" })).allocationVersion;
  const venue = await Venue.findOne({ code: "W" });
  await schedule("W", { version, allocation: slot(venue._id) }).expect(409);
  await client("owner").patch("/api/organizer/events/W").send({ title: "Reopened" }).expect(409);
  await client("owner").post("/api/organizer/events/W/unpublish").expect(409);
  await pay("p", e, "late").expect(409);
  expect((await statement("p", e).expect(200)).body).toMatchObject({ status: "Withdrawn", balance: 0, canPay: false });
  const audit = (await client("admin").get("/api/admin/audit").query({ event: "W", action: "Canceled" }).expect(200)).body.items;
  expect(audit).toHaveLength(1);
  expect(audit[0]).toMatchObject({ actorName: "admin", minute: now + 60,
    before: { allocation: { start: "09:00" }, cancellation: null }, after: { allocation: null, releasedEntries: 1 } });
});

it("X09 [p2 cancel] cancel racing a voluntary withdrawal of a paid entry always ends at the full verified refund", async () => {
  await event("W");
  const e = await enter("p", "W");
  await settled("p", e, "Paid");
  const [cancelled, withdrawn] = await Promise.all([cancel("W"), withdraw("p", e)]);
  expect(cancelled.status).toBe(200);
  expect([200, 409]).toContain(withdrawn.status);
  expect((await statement("p", e).expect(200)).body).toMatchObject({ refundEntitlement: 1001, refundDue: 1001, status: "Withdrawn" });
});

it("X10 [p2 cancel] cancel racing a payment submission leaves no pending payment", async () => {
  await event("W");
  const e = await enter("p", "W");
  const [, paid] = await Promise.all([cancel("W"), pay("p", e, "Race")]);
  expect([201, 409]).toContain(paid.status);
  expect(await Payment.countDocuments({ status: "Pending" })).toBe(0);
  if (paid.status === 201) expect((await Payment.findOne({ entry: e._id })).status).toBe("Voided");
});

it("X11 [p2 cancel] a canceled competition disappears from its judges' assignments and releases them", async () => {
  await event("C", { scheduled: true, format: "Competition", judgeIds: judgeIds() });
  expect((await client("j0").get("/api/judge/competitions").expect(200)).body.items).toHaveLength(1);
  await cancel("C").expect(200);
  expect((await client("j0").get("/api/judge/competitions").expect(200)).body.items).toEqual([]);
  // The same judges at the same time are now free for another competition.
  const other = await event("D", { format: "Competition" });
  const venue = await Venue.create({ code: "D", name: "D", seats: 100 });
  await schedule(other.code, { version: 0, judgeIds: judgeIds(), allocation: slot(venue._id) }).expect(200);
});

// ---------------------------------------------------------------- Page 2: payments and refunds

it("X12 [p2 refunds] installment amounts must be positive whole rupees; no entitlement means no refund", async () => {
  await event("W");
  const e = await enter("p", "W");
  await settled("p", e, "Paid");
  await refund(e, 1).expect(409);
  await withdraw("p", e).expect(200);
  for (const amount of [0, -1, 0.5, "10", null, undefined]) await refund(e, amount).expect(400);
  expect(await Refund.countDocuments()).toBe(0);
  await refund(e, 801).expect(201);
  await refund(e, 1).expect(409);
});

it("X13 [p2 idempotency] keys are validated, and one key cannot be reused by another actor", async () => {
  await event("W");
  await enterRaw("p", "W", undefined, "bad key!").expect(400);
  await enterRaw("p", "W", undefined, "x".repeat(129)).expect(400);
  const key = randomUUID();
  await enterRaw("p", "W", undefined, key).expect(201);
  const reused = (await enterRaw("q", "W", undefined, key).expect(409)).body;
  expect(reused.details.code).toBe("TRANSACTION_ID_REUSED");
  expect(await Entry.countDocuments()).toBe(1);
});

it("X14 [p2 statement] a payment reference is unique even after the original entry is withdrawn and its payment voided", async () => {
  await event("W");
  const e = await enter("p", "W");
  await pay("p", e, "ONCE").expect(201);
  await withdraw("p", e).expect(200);
  const again = await enter("p", "W");
  await pay("p", again, " once ").expect(409);
  expect((await client("admin").get("/api/admin/financial-history").query({ reference: "Once" }).expect(200)).body)
    .toMatchObject({ entryId: e._id, payments: [{ status: "Voided", reason: "voluntary withdrawal" }] });
  expect((await statement("p", again).expect(200)).body).toMatchObject({ balance: 1001, payments: [] });
});

it("X15 [p3 report] report filters are validated and counts every status", async () => {
  await event("W", { capacity: 1, closingMinute: now + 60 });
  const a = await enter("p", "W");
  await enter("q", "W");
  await enter("r", "W");
  await withdraw("p", a).expect(200);
  await advanceTo(now + 60).expect(200);
  const body = (await client("admin").get("/api/admin/financial-report").query({ event: "W" }).expect(200)).body;
  expect(body.counts).toEqual({ Confirmed: 1, Waiting: 0, Withdrawn: 1, Expired: 1 });
  await client("admin").get("/api/admin/financial-report").query({ organizer: "nope" }).expect(400);
  expect((await client("admin").get("/api/admin/financial-report").query({ event: "NONE" }).expect(200)).body)
    .toMatchObject({ counts: { Confirmed: 0 }, verifiedReceipts: 0, netCashRetained: 0 });
  await client("admin").get("/api/admin/financial-history").query({ entry: a._id, reference: "x" }).expect(400);
  await client("admin").get("/api/admin/financial-history").expect(400);
});

// ---------------------------------------------------------------- Page 2: attendance

it("X16 [p2 attendance] validates members and decisions, opens once, and keeps workshops free of eligibility", async () => {
  await event("W", { scheduled: true, fee: 0 });
  await enter("p", "W");
  await attendance("W", "record", { member: user("p").id, decision: "Present" }).expect(409);
  await advanceTo(now + 60).expect(200);
  await attendance("W", "open").expect(200);
  await attendance("W", "open").expect(409);
  await attendance("W", "record", { member: user("q").id, decision: "Present" }).expect(404);
  await attendance("W", "record", { member: user("p").id, decision: "Late" }).expect(400);
  await attendance("W", "record", { member: "nope", decision: "Absent" }).expect(400);
  await attendance("W", "record", { member: user("p").id, decision: "Present" }).expect(200);
  await attendance("W", "record", { member: user("p").id, decision: "Absent" }).expect(200);
  const final = (await attendance("W", "finalize").expect(200)).body.attendance;
  expect(final.roster[0]).toMatchObject({ eligibility: null, members: [{ decision: "Absent" }] });
  await attendance("W", "finalize").expect(409);
});

it("X17 [p2 attendance] after close no one can enter, and opening fixes the submitted roster", async () => {
  const comp = await event("C", { scheduled: true, format: "Competition", fee: 0, judgeIds: judgeIds() });
  const roster = await team(comp, ["p", "q", "r"]);
  const entry = await enter("p", "C", roster.id);
  await advanceTo(now + 60).expect(200);
  await enterRaw("s", "C").expect(409);
  await attendance("C", "open").expect(200);
  const stored = await Event.findById(comp._id);
  expect(stored.attendance.roster).toHaveLength(1);
  expect(stored.attendance.roster[0].members.map(m => String(m.user)).sort())
    .toEqual(["p", "q", "r"].map(name => user(name).id).sort());
  expect(String(stored.attendance.roster[0].entry)).toBe(entry._id);
});

// ---------------------------------------------------------------- Page 3: results

it("X18 [p3 results] public version selection rejects malformed versions and hides unpublished competitions", async () => {
  await event("C", { format: "Competition" });
  for (const version of ["0", "01", "-1", "abc", "1e2"]) {
    await browser(app).get("/api/results/C").query({ version }).expect(400);
  }
  await browser(app).get("/api/results/C").expect(404);
  expect((await browser(app).get("/api/results").expect(200)).body.items).toEqual([]);
});

it("X19 [p3 judging] full journey: drafts stay private, unfinished revisions never replace scores, ranking and averages round half up", async () => {
  const comp = await event("C", { scheduled: true, format: "Competition", fee: 0, judgeIds: judgeIds(), capacity: 3 });
  const one = await team(comp, ["p", "q", "r"]);
  const first = await enter("p", "C", one.id);
  await advanceTo(now + 60).expect(200);
  await attendance("C", "open").expect(200);
  for (const name of ["p", "q", "r"]) {
    await attendance("C", "record", { member: user(name).id, decision: "Present" }).expect(200);
  }
  await attendance("C", "finalize").expect(200);
  const path = (judge, kind) => "/api/judge/competitions/C/entries/" + first._id + "/" + kind;
  // Design 70,71,71 -> 70.666..; Execution 50,50,51 -> 50.333..; Impact 90 each.
  const marks = [[70, 50, 90], [71, 50, 90], [71, 51, 90]];
  for (const [index, judge] of judgeNames.entries()) {
    const [design, execution, impact] = marks[index];
    await auth(client(judge).post(path(judge, "evaluations"))).send({ design, execution, impact }).expect(201);
  }
  await auth(client("j0").put(path("j0", "draft"))).send({ design: 0 }).expect(200);
  const status = (await client("owner").get("/api/organizer/events/C/results").expect(200)).body;
  expect(status).toMatchObject({ eligibleTeams: 1, completeTeams: 1, canPublish: true });
  expect(JSON.stringify(status)).not.toContain('"design"');
  const published = (await auth(client("owner").post("/api/organizer/events/C/results")).send({}).expect(201)).body;
  // Total = 0.45*70.666.. + 0.20*50.333.. + 0.35*90 = 31.8 + 10.0666.. + 31.5 = 73.3666.. -> 73.37
  expect(published.rows).toEqual([{ teamName: one.name, rank: 1, score: "73.37" }]);
  const mine = (await client("q").get("/api/participant/entries/" + first._id + "/results").expect(200)).body;
  expect(mine.ranking).toMatchObject({ rank: 1, score: "73.37", averages: { design: "70.67", execution: "50.33", impact: "90.00" } });
  expect(mine.canAppeal).toBe(false);
  expect((await client("p").get("/api/participant/entries/" + first._id + "/results").expect(200)).body.canAppeal).toBe(true);
});

it("X20 [p3 appeals] an accepted appeal on a non-integer average republishes every team once and keeps judge records", async () => {
  const comp = await event("C", { scheduled: true, format: "Competition", fee: 0, judgeIds: judgeIds(), capacity: 3 });
  const one = await team(comp, ["p", "q", "r"]);
  const entry = await enter("p", "C", one.id);
  await advanceTo(now + 60).expect(200);
  await attendance("C", "open").expect(200);
  for (const name of ["p", "q", "r"]) await attendance("C", "record", { member: user(name).id, decision: "Present" }).expect(200);
  await attendance("C", "finalize").expect(200);
  for (const [index, judge] of judgeNames.entries()) {
    await auth(client(judge).post("/api/judge/competitions/C/entries/" + entry._id + "/evaluations"))
      .send({ design: 70 + (index === 0 ? 1 : 0), execution: 60, impact: 50 }).expect(201);
  }
  await auth(client("owner").post("/api/organizer/events/C/results")).send({}).expect(201);
  const appeal = (await auth(client("p").post("/api/participant/entries/" + entry._id + "/appeal"))
    .send({ criterion: "design", grounds: "Judge one mis-keyed design." }).expect(201)).body;
  // Disputed average 70.33 is not an integer, so a certified 70 differs from it.
  const ruled = (await auth(client("admin").put("/api/admin/appeals/" + appeal._id + "/ruling"))
    .send({ decision: "Accepted", reasons: "Certified.", version: 1, certifiedScore: 70 }).expect(200)).body;
  expect(ruled.ruling).toMatchObject({ reviewedVersion: 1, resultingVersion: 2, certifiedScore: 70 });
  const versions = (await browser(app).get("/api/results/C").expect(200)).body;
  expect(versions.versions.map(v => v.version)).toEqual([2, 1]);
  expect((await browser(app).get("/api/results/C").query({ version: "1" }).expect(200)).body.rows[0].score).not
    .toBe(versions.rows[0].score);
  expect(await Evaluation.countDocuments({ version: { $gt: 0 } })).toBe(3);
  expect((await Evaluation.findOne({ judge: user("j0")._id })).scores.design).toBe(71);
  await auth(client("p").post("/api/participant/entries/" + entry._id + "/appeal"))
    .send({ criterion: "impact", grounds: "Second try." }).expect(409);
});
