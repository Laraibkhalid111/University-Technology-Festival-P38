import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { createApp } from "../../app.js";
import Festival from "../../models/admin/Festival.js";
import Venue from "../../models/admin/Venue.js";
import Event from "../../models/organizer/Event.js";
import Entry from "../../models/participant/Entry.js";
import Payment from "../../models/participant/Payment.js";
import Refund from "../../models/participant/Refund.js";
import Audit from "../../models/admin/Audit.js";
import Operation from "../../models/admin/Operation.js";
import { Invitation, Notice, Team } from "../../models/participant/teams.js";
import { connectTestDatabase, disconnectTestDatabase } from "../helpers/testDatabase.js";
import { signedInAs, browser } from "../helpers/accounts.js";
import { testConfig } from "../helpers/testConfig.js";
import { parseFestivalDateTime } from "../../utils/clock.js";

const app = createApp({ config: testConfig });
const people = {};
const judges = [];
const now = parseFestivalDateTime("2027-05-01T09:00");
const day = "2027-05-10";
const client = name => people[name].client;
const user = name => people[name].user;
const auth = (request, key = randomUUID()) => request.set("Idempotency-Key", key);
const entryId = entry => entry._id;
const statuses = async (...requests) => (await Promise.all(requests)).map(r => r.status).sort();

beforeAll(async () => {
  await connectTestDatabase();
  const roles = { admin: "Administrator", owner: "Organizer", other: "Organizer",
    p: "Participant", q: "Participant", r: "Participant", s: "Participant", t: "Participant", v: "Participant" };
  for (const [name, role] of Object.entries(roles)) people[name] = await signedInAs(app, role, { name, email: name + "@example.com" });
  for (let index = 0; index < 3; index++) {
    const { user: judge } = await signedInAs(app, "Judge", { email: "judge" + index + "@example.com" });
    judges.push(judge._id);
  }
});
afterAll(disconnectTestDatabase);
beforeEach(async () => {
  for (const model of [Entry, Event, Festival, Venue, Audit, Operation, Payment, Refund, Notice, Invitation, Team]) await model.deleteMany({});
  await Festival.create({ title: "P38", firstDate: day, datesLocked: true, clockMinute: now });
});

async function event(code, options = {}) {
  const { scheduled, owner = "owner", ...fields } = options;
  const venue = scheduled && await Venue.create({ code, name: code + " Hall", seats: 100 });
  return Event.create({ code, ownerId: user(owner)._id, title: code, description: code,
    format: "Workshop", fee: 1001, capacity: 2, published: true, openingMinute: now - 60, closingMinute: now + 60,
    ...(venue && { allocation: { venue: venue._id, day, start: "09:00", end: "10:00" }, allocationVersion: 1 }),
    ...fields });
}
async function team(e, names) {
  return Team.create({ event: e._id, code: e.code, name: "Roster", captain: user(names[0])._id,
    members: names.map(name => user(name)._id) });
}
const enter = async (who, code, teamId) => (await auth(client(who).post("/api/participant/events/" + code + "/entries"))
  .send(teamId ? { teamId } : {}).expect(201)).body;
const pay = (who, e, reference, amount = e.invoice.charge, key) =>
  auth(client(who).post("/api/participant/entries/" + entryId(e) + "/payments"), key).send({ reference, amount });
const accept = (id, decision = "verify", reason, who = "admin", key) =>
  auth(client(who).put("/api/admin/payments/" + id + "/decision"), key).send({ decision, reason });
const statement = (who, e) => client(who).get("/api/participant/entries/" + entryId(e) + "/statement");
const history = query => client("admin").get("/api/admin/financial-history").query(query);
const refund = (e, amount, key = randomUUID()) =>
  auth(client("admin").post("/api/admin/entries/" + entryId(e) + "/refunds"), key).send({ amount });
const withdraw = (who, e, key) => auth(client(who).post("/api/entries/" + entryId(e) + "/withdraw"), key)
  .send(who === "owner" ? { reason: "Organizer withdrawal" } : {});
const cancel = (code, who = "admin", key) => auth(client(who).post("/api/admin/events/" + code + "/cancel"), key).send({});
const advance = () => client("admin").post("/api/admin/festival/advance-clock").send({ clock: "2027-05-01T10:00" });
const attendance = (code, action, who = "owner", body = {}) =>
  auth(client(who).post("/api/organizer/events/" + code + "/attendance/" + action)).send(body);
const record = (code, who, decision) => attendance(code, "record", "owner", { member: user(who).id, decision });
const report = (query = {}) => client("admin").get("/api/admin/financial-report").query(query);
async function settled(who, e, ref) {
  const id = (await pay(who, e, ref).expect(201)).body.payments.find(payment => payment.status === "Pending")._id;
  return (await accept(id).expect(200)).body;
}

it("F01 uses exact outstanding balance; zero and settled entries cannot pay", async () => {
  await event("W");
  await event("Z", { fee: 0 });
  const e = await enter("p", "W"), zero = await enter("p", "Z");
  await pay("p", e, "part", 1000).expect(400);
  await pay("p", e, "over", 1002).expect(400);
  await pay("q", e, "not-mine").expect(403);
  await pay("p", zero, "zero", 1).expect(409);
  const result = await settled("p", e, "Valid");
  expect(result).toMatchObject({ verifiedAmount: 1001, balance: 0, settled: true });
  await pay("p", e, "again").expect(409);
  await statement("q", e).expect(404);
});

it("F02 only permits the recorded captain to pay but allows every original roster member to read after withdrawal and re-entry", async () => {
  const comp = await event("T", { format: "Competition" });
  const roster = await team(comp, ["p", "q", "r"]);
  const e = await enter("p", "T", roster.id);
  await pay("q", e, "member").expect(403);
  await settled("p", e, "captain");
  await withdraw("p", e).expect(200);
  for (const name of ["p", "q", "r"]) {
    expect((await statement(name, e).expect(200)).body).toMatchObject({ status: "Withdrawn", refundEntitlement: 801, verifiedAmount: 1001 });
  }
  const again = await enter("p", "T", roster.id);
  expect(again._id).not.toBe(e._id);
  expect((await statement("q", again).expect(200)).body).toMatchObject({ balance: 1001, verifiedAmount: 0 });
});

it("F03 trims and compares references across events including rejected and replaced payments", async () => {
  await event("W");
  await event("X");
  const e = await enter("p", "W"), x = await enter("q", "X");
  const pending = (await pay("p", e, "  Ref ABC  ").expect(201)).body.payments[0];
  expect(pending.reference).toBe("Ref ABC");
  await pay("p", e, "second").expect(409);
  await pay("q", x, "ref abc").expect(409);
  await accept(pending._id, "reject").expect(400);
  await accept(pending._id, "reject", "Not matched", "owner").expect(403);
  await accept(pending._id, "verify", undefined, "q").expect(403);
  const rejected = (await accept(pending._id, "reject", "Not matched").expect(200)).body;
  expect(rejected).toMatchObject({ balance: 1001, verifiedAmount: 0, payments: [{ status: "Rejected", reason: "Not matched" }] });
  await accept(pending._id).expect(409);
  await pay("p", e, "REF ABC").expect(409);
  expect((await history({ reference: " ref abc " }).expect(200)).body.entryId).toBe(e._id);
  expect((await report().expect(200)).body.verifiedReceipts).toBe(0);
  await settled("p", e, "replacement");
});

it("F04 serializes concurrent submissions on the same entry and across normalized references", async () => {
  await event("W"); await event("X");
  const a = await enter("p", "W"), b = await enter("q", "X");
  expect(await statuses(pay("p", a, "R"), pay("p", a, "S"))).toEqual([201, 409]);
  const winner = await Payment.findOne({ entry: a._id });
  await accept(winner.id, "reject", "Try again").expect(200);
  expect(await statuses(pay("p", a, "GLOBAL"), pay("q", b, " global "))).toEqual([201, 409]);
  expect(await Payment.countDocuments({ referenceKey: "global" })).toBe(1);
});

it("F05 replays verification and rejects idempotency key reuse without extra receipts", async () => {
  await event("W"); const e = await enter("p", "W");
  const payment = (await pay("p", e, "A").expect(201)).body.payments[0];
  const key = randomUUID();
  const results = await Promise.all([accept(payment._id, "verify", undefined, "admin", key),
    accept(payment._id, "verify", undefined, "admin", key)]);
  expect(results.map(result => result.status)).toEqual([200, 200]);
  expect(results[0].body).toEqual(results[1].body);
  expect((await accept(payment._id, "reject", "changed", "admin", key).expect(409)).body.details.code).toBe("TRANSACTION_ID_REUSED");
  expect((await report().expect(200)).body.verifiedReceipts).toBe(1001);
  expect(await Audit.countDocuments({ action: "Payment verified" })).toBe(1);
});

it("F06 concurrent verification and rejection leave one audit and one outcome", async () => {
  await event("W"); const e = await enter("p", "W");
  const payment = (await pay("p", e, "A").expect(201)).body.payments[0];
  expect(await statuses(accept(payment._id), accept(payment._id, "reject", "Reason"))).toEqual([200, 409]);
  const status = (await Payment.findById(payment._id)).status;
  expect((await report().expect(200)).body.verifiedReceipts).toBe(status === "Verified" ? 1001 : 0);
  expect(await Audit.countDocuments({ action: { $in: ["Payment verified", "Payment rejected"] } })).toBe(1);
});

it("F07 organizer withdrawal refunds the whole verified amount, voids pending and unpaid balances, and fills vacancies", async () => {
  await event("W", { capacity: 3 });
  const a = await enter("p", "W"), b = await enter("q", "W"), c = await enter("r", "W");
  const waiting = await enter("s", "W");
  await settled("p", a, "Paid");
  await pay("q", b, "Pending").expect(201);
  const key = randomUUID();
  await withdraw("owner", a, key).expect(200);
  await withdraw("owner", a, key).expect(200);
  await withdraw("owner", b).expect(200);
  await withdraw("p", c).expect(403);
  await withdraw("owner", c).expect(200);
  expect((await history({ entry: a._id }).expect(200)).body).toMatchObject({ refundDue: 1001, verifiedAmount: 1001, balance: 0 });
  expect((await history({ entry: b._id }).expect(200)).body).toMatchObject({ balance: 0, verifiedAmount: 0, payments: [{ status: "Voided" }] });
  expect((await history({ entry: c._id }).expect(200)).body).toMatchObject({ balance: 0, verifiedAmount: 0, refundEntitlement: 0 });
  expect((await Entry.findById(waiting._id)).status).toBe("Confirmed");
  expect(await Notice.countDocuments({ entry: a._id, action: "Withdrawn" })).toBe(1);
});

it("F08 verification racing with withdrawal cannot leave payment partially applied", async () => {
  await event("W"); const e = await enter("p", "W");
  const payment = (await pay("p", e, "A").expect(201)).body.payments[0];
  await Promise.all([accept(payment._id), withdraw("p", e).expect(200)]);
  const view = (await statement("p", e).expect(200)).body;
  expect(view.balance).toBe(0);
  expect(view.refundEntitlement).toBe(view.verifiedAmount ? 801 : 0);
  expect(view.payments[0].status).toBe(view.verifiedAmount ? "Verified" : "Voided");
});

it("F09 installments can be partial, replay safely, and cannot exceed the remaining entitlement", async () => {
  await event("W"); const e = await enter("p", "W");
  await settled("p", e, "A"); await withdraw("p", e).expect(200);
  const key = randomUUID();
  const first = (await refund(e, 300, key).expect(201)).body;
  expect(first).toMatchObject({ refundDue: 501, refundsPaid: 300 });
  expect((await refund(e, 300, key).expect(201)).body).toEqual(first);
  await refund(e, 301, key).expect(409);
  await refund(e, 502).expect(409);
  expect(await statuses(refund(e, 501), refund(e, 501))).toEqual([201, 409]);
  expect(await Refund.countDocuments()).toBe(2);
  expect((await history({ entry: e._id }).expect(200)).body).toMatchObject({ refundDue: 0, refundsPaid: 801 });
});

it("F10 cancellation increases an 80% entitlement after installments and preserves verified vs pending status", async () => {
  await event("W");
  const a = await enter("p", "W"), b = await enter("q", "W");
  await settled("p", a, "Paid"); await withdraw("p", a).expect(200);
  await refund(a, 300).expect(201);
  await pay("q", b, "Unverified").expect(201);
  const key = randomUUID();
  const first = (await cancel("W", "admin", key).expect(200)).body;
  expect((await cancel("W", "admin", key).expect(200)).body).toEqual(first);
  await cancel("W").expect(409);
  expect((await history({ reference: "paid" }).expect(200)).body).toMatchObject({
    refundEntitlement: 1001, refundsPaid: 300, refundDue: 701, payments: [{ status: "Verified" }],
  });
  expect((await history({ reference: "unverified" }).expect(200)).body).toMatchObject({
    status: "Withdrawn", balance: 0, payments: [{ status: "Voided", reason: "event cancellation" }],
  });
  expect(await Notice.countDocuments({ code: "W", action: "Canceled" })).toBe(2);
  const audits = (await client("admin").get("/api/admin/audit").query({ event: "W", action: "Payment voided" }).expect(200)).body.items;
  expect(audits).toHaveLength(1);
  expect(audits[0]).toMatchObject({ actorName: "System", actor: null, minute: now, before: { status: "Pending" }, after: { status: "Voided" } });
});

it("F11 races cancellation with verification and refunds while preserving historical amounts", async () => {
  await event("W"); const a = await enter("p", "W"), b = await enter("q", "W");
  await settled("p", a, "A"); await withdraw("p", a).expect(200);
  const pending = (await pay("q", b, "B").expect(201)).body.payments[0];
  const outcomes = await Promise.all([cancel("W").expect(200), refund(a, 950), accept(pending._id)]);
  const old = (await history({ entry: a._id }).expect(200)).body;
  const recent = (await history({ entry: b._id }).expect(200)).body;
  expect(old).toMatchObject({ refundEntitlement: 1001, refundDue: outcomes[1].status === 201 ? 51 : 1001 });
  expect(recent).toMatchObject({ balance: 0, status: "Withdrawn",
    verifiedAmount: outcomes[2].status === 200 ? 1001 : 0, refundEntitlement: outcomes[2].status === 200 ? 1001 : 0 });
});

it("F12 reports by organizer and event jointly and excludes pending/rejected amounts", async () => {
  await event("A"); await event("B", { owner: "other" });
  const a = await enter("p", "A"), b = await enter("p", "B");
  await settled("p", a, "A"); await withdraw("p", a).expect(200); await refund(a, 300).expect(201);
  await pay("p", b, "B").expect(201);
  expect((await report({ organizer: user("owner").id, event: "A" }).expect(200)).body).toMatchObject({
    counts: { Withdrawn: 1, Confirmed: 0 }, verifiedReceipts: 1001, refundsPaid: 300, refundsOutstanding: 501, netCashRetained: 701,
  });
  expect((await report({ organizer: user("other").id, event: "A" }).expect(200)).body).toMatchObject({ verifiedReceipts: 0, refundsPaid: 0 });
  expect((await report({ event: "B" }).expect(200)).body).toMatchObject({ counts: { Confirmed: 1 }, netCashRetained: 0 });
  await client("q").get("/api/admin/financial-history").query({ entry: a._id }).expect(403);
  await client("owner").get("/api/admin/financial-report").expect(403);
});

it("F13 checks attendance ownership, schedule, exact closing boundary, settlement and irreversible finalization", async () => {
  const e = await event("W", { scheduled: true });
  await event("U");
  const paid = await enter("p", "W"); await enter("q", "W");
  await settled("p", paid, "A");
  await attendance("W", "open").expect(409);
  await attendance("W", "open", "other").expect(404);
  await attendance("W", "open", "p").expect(403);
  await advance().expect(200);
  await attendance("U", "open").expect(409);
  await attendance("W", "open").expect(200);
  await auth(client("owner").put("/api/organizer/events/W/schedule"))
    .send({ version: 1, allocation: { venueId: String(e.allocation.venue), day, start: "11:00", end: "12:00" } }).expect(409);
  await withdraw("p", paid).expect(409);
  await cancel("W").expect(409);
  await attendance("W", "finalize").expect(409);
  await record("W", "q", "Present").expect(409);
  await record("W", "q", "Absent").expect(200);
  await record("W", "p", "Present").expect(200);
  const final = (await attendance("W", "finalize").expect(200)).body.attendance;
  expect(final.finalizedMinute).toBe(now + 60);
  expect(final.roster.every(row => row.eligibility === null)).toBe(true);
  await record("W", "p", "Absent").expect(409);
});

it.each([
  [["p", "q", "r", "s"], ["p", "q", "r"], true, 3],
  [["p", "q", "r", "s"], ["q", "r", "s"], false, 3],
  [["p", "q", "r", "s", "t"], ["p", "q", "r"], false, 4],
  [["p", "q", "r", "s", "t"], ["p", "q", "r", "s"], true, 4],
  [["p", "q", "r"], ["p", "q"], false, 3],
])("F14 applies captain and 75%% rules to %j with present %j", async (names, present, qualified, required) => {
  const e = await event("T", { scheduled: true, format: "Competition", fee: 0, judgeIds: judges });
  const roster = await team(e, names);
  const entry = await enter("p", "T", roster.id);
  await advance().expect(200); await attendance("T", "open").expect(200);
  for (const name of names) await record("T", name, present.includes(name) ? "Present" : "Absent").expect(200);
  await attendance("T", "finalize").expect(200);
  const view = (await statement(names.at(-1), entry).expect(200)).body.eligibility;
  expect(view).toMatchObject({ qualified, required, present: present.length });
  expect(view.reasons.length > 0).toBe(!qualified);
  expect(view.rank).toBeUndefined();
});

it("F15 attendance and cancellation race; only one terminal choice persists", async () => {
  await event("W", { scheduled: true }); await advance().expect(200);
  expect(await statuses(cancel("W"), attendance("W", "open"))).toEqual([200, 409]);
  const stored = await Event.findOne({ code: "W" });
  expect(Boolean(stored.attendance) !== Boolean(stored.cancellation)).toBe(true);
});

it("F16 releases venue, judges, entries and invitations, leaving a public cancellation record and settling another queue", async () => {
  const a = await event("A", { scheduled: true, format: "Competition", judgeIds: judges });
  const b = await event("B", { scheduled: true, capacity: 1 });
  const group = await team(a, ["p", "q", "r"]);
  const e = await enter("p", "A", group.id);
  const idle = await team(a, ["t"]);
  await Invitation.create({ event: a._id, code: a.code, team: idle._id, teamName: idle.name,
    recipient: user("v")._id, sender: user("t")._id, minute: now, outcome: "Pending" });
  const holder = await enter("s", "B");
  const waiting = await enter("p", "B");
  await withdraw("s", holder).expect(200);
  expect((await Entry.findById(waiting._id)).status).toBe("Waiting");
  await cancel("A", "owner").expect(403);
  await event("D", { published: false }); await cancel("D").expect(409);
  await cancel("A").expect(200);
  const stored = await Event.findById(a.id);
  expect(stored.allocation).toBeUndefined(); expect(stored.judgeIds).toHaveLength(0);
  expect((await Entry.findById(e._id)).status).toBe("Withdrawn");
  expect((await Entry.findById(waiting._id)).status).toBe("Confirmed");
  expect(await Invitation.countDocuments({ event: a._id, outcome: "Pending" })).toBe(0);
  await client("owner").post("/api/organizer/events/A/publish").expect(409);
  await auth(client("p").post("/api/participant/events/A/entries")).send({ teamId: group.id }).expect(409);
  const view = (await browser(app).get("/api/events/A").expect(200)).body;
  expect(view).toMatchObject({ allocation: null, remainingPlaces: 0, event: { state: "Canceled" } });
  const replacements = await event("C", { format: "Competition" });
  await auth(client("owner").put("/api/organizer/events/" + replacements.code + "/schedule")).send({
    version: 0, judgeIds: judges.map(String), allocation: { venueId: String(a.allocation.venue), day, start: "09:00", end: "10:00" },
  }).expect(200);
  expect(await Notice.countDocuments({ code: "A", action: "Canceled" })).toBe(3);
  expect(b.allocation).toBeTruthy();
});

it("F17 aborts every cancellation effect if notification insertion fails", async () => {
  await event("W", { scheduled: true }); const e = await enter("p", "W");
  await pay("p", e, "A").expect(201);
  const insertion = vi.spyOn(Notice, "insertMany").mockRejectedValueOnce(new Error("Simulated notice persistence failure"));
  try { await cancel("W").expect(500); } finally { insertion.mockRestore(); }
  expect((await Event.findOne({ code: "W" })).cancellation).toBeUndefined();
  expect((await Entry.findById(e._id)).status).toBe("Confirmed");
  expect((await Payment.findOne({ entry: e._id })).status).toBe("Pending");
  expect(await Audit.countDocuments({ action: "Canceled" })).toBe(0);
});

it("F18 concurrent opening and rescheduling leave a fixed roster and whichever allocation existed at opening", async () => {
  const e = await event("W", { scheduled: true });
  await enter("p", "W"); await advance().expect(200);
  const mover = auth(client("owner").put("/api/organizer/events/W/schedule"))
    .send({ version: 1, allocation: { venueId: String(e.allocation.venue), day, start: "11:00", end: "12:00" } });
  const [opened, moved] = await Promise.all([attendance("W", "open"), mover]);
  expect(opened.status).toBe(200);
  expect([200, 409]).toContain(moved.status);
  const stored = await Event.findById(e.id);
  expect(stored.attendance.roster).toHaveLength(1);
  expect(stored.allocation.start).toBe(moved.status === 200 ? "11:00" : "09:00");
});

it("F19 voluntary unpaid and pending withdrawals void balances without creating entitlements", async () => {
  await event("W");
  const unpaid = await enter("p", "W"), pending = await enter("q", "W");
  await pay("q", pending, "Pending").expect(201);
  await withdraw("p", unpaid).expect(200);
  await withdraw("q", pending).expect(200);
  expect((await statement("p", unpaid).expect(200)).body).toMatchObject({
    balanceVoided: true, balance: 0, refundEntitlement: 0, verifiedAmount: 0,
  });
  expect((await statement("q", pending).expect(200)).body).toMatchObject({
    balance: 0, refundEntitlement: 0, payments: [{ status: "Voided", reason: "voluntary withdrawal" }],
  });
});

it("F20 rejects operation IDs reused across payment and refund operations and refuses unauthorized refunds", async () => {
  await event("W"); const e = await enter("p", "W");
  const key = randomUUID();
  const pending = (await pay("p", e, "A").expect(201)).body.payments[0];
  await accept(pending._id, "verify", undefined, "admin", key).expect(200);
  await withdraw("p", e).expect(200);
  expect((await refund(e, 1, key).expect(409)).body.details.code).toBe("TRANSACTION_ID_REUSED");
  await auth(client("owner").post("/api/admin/entries/" + e._id + "/refunds")).send({ amount: 1 }).expect(403);
  await client("admin").post("/api/admin/entries/" + e._id + "/refunds").send({ amount: 1 }).expect(400);
  expect(await Refund.countDocuments()).toBe(0);
});

it("F21 checks current verified receipts when recording attendance even after the roster has locked", async () => {
  await event("W", { scheduled: true });
  const e = await enter("p", "W");
  await advance().expect(200);
  await attendance("W", "open").expect(200);
  await record("W", "p", "Present").expect(409);
  await settled("p", e, "Late simulated payment");
  const result = (await record("W", "p", "Present").expect(200)).body.attendance;
  expect(result.roster[0]).toMatchObject({ settled: true, members: [{ decision: "Present" }] });
  await attendance("W", "finalize", "other").expect(404);
  await attendance("W", "finalize").expect(200);
});

it("F22 a fully refunded historical entry remains fully refunded after cancellation", async () => {
  await event("W"); const e = await enter("p", "W");
  await settled("p", e, "Historical");
  await withdraw("owner", e).expect(200);
  const before = (await refund(e, 1001).expect(201)).body;
  await cancel("W").expect(200);
  const after = (await statement("p", e).expect(200)).body;
  expect(after).toMatchObject({ refundEntitlement: 1001, refundsPaid: 1001, refundDue: 0 });
  expect(after.installments).toEqual(before.installments);
  await refund(e, 1).expect(409);
});

it("F23 distinct concurrent verification requests and rejected-payment retries have only one audit effect", async () => {
  await event("W"); const a = await enter("p", "W"), b = await enter("q", "W");
  const first = (await pay("p", a, "A").expect(201)).body.payments[0];
  expect(await statuses(accept(first._id), accept(first._id))).toEqual([200, 409]);
  const second = (await pay("q", b, "B").expect(201)).body.payments[0];
  const key = randomUUID();
  const rejected = (await accept(second._id, "reject", "Unmatched", "admin", key).expect(200)).body;
  expect((await accept(second._id, "reject", "Unmatched", "admin", key).expect(200)).body).toEqual(rejected);
  expect(await Audit.countDocuments({ action: "Payment verified" })).toBe(1);
  expect(await Audit.countDocuments({ action: "Payment rejected" })).toBe(1);
});
