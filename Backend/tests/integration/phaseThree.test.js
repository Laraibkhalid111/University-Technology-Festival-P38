import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { createApp } from "../../app.js";
import Appeal from "../../models/organizer/Appeal.js";
import Entry from "../../models/participant/Entry.js";
import Evaluation from "../../models/organizer/Evaluation.js";
import Event from "../../models/organizer/Event.js";
import Festival from "../../models/admin/Festival.js";
import Publication from "../../models/organizer/Publication.js";
import Venue from "../../models/admin/Venue.js";
import { Notice, Team } from "../../models/participant/teams.js";
import { connectTestDatabase, clearTestDatabase, disconnectTestDatabase } from "../helpers/testDatabase.js";
import { signedInAs, browser } from "../helpers/accounts.js";
import { testConfig } from "../helpers/testConfig.js";
import { parseFestivalDateTime, formatFestivalMinute } from "../../utils/clock.js";

const app = createApp({ config: testConfig });
const people = {};
const day = "2027-05-10", now = parseFestivalDateTime("2027-05-01T09:00");
const roles = { owner: "Organizer", other: "Organizer", admin: "Administrator", j1: "Judge", j2: "Judge", j3: "Judge", j4: "Judge",
  p: "Participant", q: "Participant", r: "Participant" };
const judgeNames = ["j1", "j2", "j3"];
const actor = name => people[name].user;
const client = name => people[name].client;
const key = (request, id = randomUUID()) => request.set("Idempotency-Key", id);
const scores = (design = 70, execution = design, impact = design) => ({ design, execution, impact });
let serial = 0;

beforeAll(connectTestDatabase);
afterAll(disconnectTestDatabase);
beforeEach(async () => {
  await clearTestDatabase();
  serial = 0;
  await Festival.create({ title: "P38", firstDate: day, datesLocked: true, clockMinute: now });
  for (const name of Object.keys(roles)) people[name] = await signedInAs(app, roles[name], { name, email: name + "@example.com" });
});

async function fixture({ code = "T", teams = 1, absent = [], final = true, format = "Competition" } = {}) {
  const venue = await Venue.create({ code, name: "Hall " + code, seats: 60 });
  const event = await Event.create({ code, title: code + " Design", description: "Design festival", ownerId: actor("owner")._id,
    format, capacity: 12, fee: 0, published: true, openingMinute: now - 120, closingMinute: now - 60,
    allocationVersion: 1, allocation: { venue: venue._id, day, start: "09:00", end: "10:00" },
    judgeIds: format === "Competition" ? judgeNames.map(j => actor(j)._id) : [] });
  const rows = [], entries = [];
  for (let i = 0; i < teams; i++) {
    const captain = ["p", "q", "r"][i];
    const members = [actor(captain)._id, people[captain + "x"]?.user._id, people[captain + "y"]?.user._id];
    for (let j = 1; j <= 2; j++) {
      const name = captain + (j === 1 ? "x" : "y");
      if (!people[name] || !await people[name].user.constructor.exists({ _id: people[name].user._id })) {
        people[name] = await signedInAs(app, "Participant", { name, email: name + "@example.com" });
      }
      members[j] = actor(name)._id;
    }
    const team = await Team.create({ event: event._id, code, name: "Team " + (i + 1), captain: members[0], members, status: "Confirmed" });
    const entry = await Entry.create({ event: event._id, code, team: team._id, teamName: team.name, captain: members[0], members,
      division: "A", sequence: ++serial, submittedMinute: now - 110 + i, confirmedMinute: now - 95 - i, status: "Confirmed" });
    entries.push(entry);
    rows.push({ entry: entry._id, teamName: team.name, captain: members[0],
      members: members.map((user, member) => ({ user, decision: absent.includes(i) && member === 0 ? "Absent" : "Present" })) });
  }
  event.attendance = { openedMinute: now - 10, ...(final && { finalizedMinute: now - 1 }), roster: rows };
  await event.save();
  return { event, entries };
}

const evaluation = (who, entry, values, token) =>
  key(client(who).post("/api/judge/competitions/" + entry.code + "/entries/" + entry.id + "/evaluations"), token).send(values);
const draft = (who, entry, values) =>
  key(client(who).put("/api/judge/competitions/" + entry.code + "/entries/" + entry.id + "/draft")).send(values);
const publish = (code = "T", who = "owner", token) =>
  key(client(who).post("/api/organizer/events/" + code + "/results"), token).send({});
const appeal = (who, entry, body = { criterion: "design", grounds: "Please review the assessment." }, token) =>
  key(client(who).post("/api/participant/entries/" + entry.id + "/appeal"), token).send(body);
const rule = (id, body, token, who = "admin") =>
  key(client(who).put("/api/admin/appeals/" + id + "/ruling"), token).send(body);
const member = (who, entry) => client(who).get("/api/participant/entries/" + entry.id + "/results");
const publicView = (code = "T", version) => browser(app).get("/api/results/" + code).query(version ? { version } : {});
const advance = offset => client("admin").post("/api/admin/festival/advance-clock")
  .send({ clock: formatFestivalMinute(now + offset) });
const reassigned = event => key(client("owner").put("/api/organizer/events/" + event.code + "/schedule"))
  .send({ version: event.allocationVersion, judgeIds: ["j2","j3","j4"].map(name => actor(name).id) });
const accepted = (version, certifiedScore) => ({ version, certifiedScore, decision: "Accepted", reasons: "Verified certified score." });
const rejected = version => ({ version, decision: "Rejected", reasons: "Submissions were correctly applied." });
const outcomes = async (...requests) => (await Promise.all(requests)).map(result => result.status).sort();

async function evaluateAll(entries, values = [scores(70), scores(60), scores(50)]) {
  for (let i = 0; i < entries.length; i++) {
    for (const judge of judgeNames) await evaluation(judge, entries[i], values[i]).expect(201);
  }
}

it("J01 restricts assignments, session details, eligible teams and private draft/revision data", async () => {
  const { entries: [ranked, excluded] } = await fixture({ teams: 2, absent: [1] });
  const [item] = (await client("j1").get("/api/judge/competitions").expect(200)).body.items;
  expect(item).toMatchObject({ code: "T", allocation: { day, start: "09:00" }, teams: [{ entry: ranked.id, submissions: [] }] });
  expect((await client("j4").get("/api/judge/competitions").expect(200)).body.items).toEqual([]);
  await client("owner").get("/api/judge/competitions").expect(403);
  await client("p").get("/api/judge/competitions").expect(403);
  await draft("j4", ranked, scores()).expect(404);
  await evaluation("j1", excluded, scores()).expect(404);
  await draft("j1", ranked, { design: 0 }).expect(200);
  const team = who => client(who).get("/api/judge/competitions");
  expect((await team("j2")).body.items[0].teams[0].draft).toBeNull();
  expect((await team("j1")).body.items[0].teams[0].draft).toEqual({ design: 0 });
  await evaluation("j1", ranked, { ...scores(), judge: actor("j2").id }).expect(400);
  await publicView().expect(404);
});

it("J02 requires finalized qualification, rejects workshop scoring, and validates inclusive whole-number endpoints", async () => {
  const { event, entries: [entry] } = await fixture({ final: false });
  await draft("j1", entry, { execution: 40 }).expect(409);
  await evaluation("j1", entry, scores()).expect(409);
  const { entries: [workshop] } = await fixture({ code: "W", format: "Workshop" });
  await evaluation("j1", workshop, scores()).expect(404);
  event.attendance.finalizedMinute = now;
  await event.save();
  for (const score of [-1, 101, 0.5, "30", null]) {
    await evaluation("j1", entry, scores(score)).expect(400);
  }
  await evaluation("j1", entry, { design: 0, impact: 100 }).expect(400);
  await evaluation("j1", entry, scores(0, 100, 0)).expect(201);
});

it("J03 drafts do not lock assignments, but the first submitted evaluation does", async () => {
  const { event, entries: [entry] } = await fixture();
  await draft("j1", entry, { design: 10 }).expect(200);
  await reassigned(event).expect(200);
  await client("j1").get("/api/judge/competitions").expect(200).expect({ items: [] });
  await evaluation("j1", entry, scores()).expect(404);
  await evaluation("j4", entry, scores()).expect(201);
  const saved = await Event.findById(event.id);
  expect(saved.judgesLockedMinute).toBe(now);
  await key(client("owner").put("/api/organizer/events/T/schedule"))
    .send({ version: saved.allocationVersion, judgeIds: judgeNames.map(j => actor(j).id) }).expect(409);
  expect(await Evaluation.countDocuments({ version: 0 })).toBe(1);
});

it("J04 serializes the first submission against assignment replacement", async () => {
  const { event, entries: [entry] } = await fixture();
  const [submitted, moved] = await Promise.all([evaluation("j1", entry, scores()), reassigned(event)]);
  const saved = await Event.findById(event.id);
  if (submitted.status === 201) {
    expect(moved.status).toBe(409);
    expect(saved.judgesLockedMinute).toBe(now);
  } else {
    expect(submitted.status).toBe(404);
    expect(moved.status).toBe(200);
    expect(saved.judgesLockedMinute).toBeUndefined();
  }
});

it("J05 preserves versions, identity, timestamp and current score through drafts and retries", async () => {
  const { entries: [entry] } = await fixture();
  const first = (await evaluation("j1", entry, scores(90, 80, 70)).expect(201)).body;
  expect(first).toMatchObject({ judge: actor("j1").id, version: 1, minute: now, scores: scores(90, 80, 70) });
  await draft("j1", entry, { impact: 0 }).expect(200);
  expect(await Evaluation.countDocuments({ version: 1 })).toBe(1);
  await advance(1).expect(200);
  const token = randomUUID();
  const replies = await Promise.all([evaluation("j1", entry, scores(100), token), evaluation("j1", entry, scores(100), token)]);
  expect(replies.map(r => r.status)).toEqual([201, 201]);
  expect(replies[0].body).toEqual(replies[1].body);
  expect(replies[0].body).toMatchObject({ version: 2, minute: now + 1 });
  expect(await Evaluation.countDocuments({ version: { $gt: 0 } })).toBe(2);
  expect((await Evaluation.findOne({ version: 1 })).scores.design).toBe(90);
});

it("J06 concurrent independent submissions append consecutive versions", async () => {
  const { entries: [entry] } = await fixture();
  const replies = await Promise.all([evaluation("j3", entry, scores(0)), evaluation("j3", entry, scores(100))]);
  expect(replies.map(r => r.status)).toEqual([201, 201]);
  expect(replies.map(r => r.body.version).sort()).toEqual([1, 2]);
});

it("J07 publication requires owner, qualification and all judges for every eligible team", async () => {
  await fixture({ code: "NONE", absent: [0] });
  await publish("NONE").expect(409);
  const { entries } = await fixture({ teams: 2 });
  await publish("T", "other").expect(404);
  await publish("T", "admin").expect(403);
  await publish().expect(409);
  await evaluateAll([entries[0]]);
  await evaluation("j1", entries[1], scores()).expect(201);
  await publish().expect(409);
  const status = (await client("owner").get("/api/organizer/events/T/results").expect(200)).body;
  expect(status).toMatchObject({ eligibleTeams: 2, completeTeams: 1, canPublish: false });
  expect(status.teams).toBeUndefined();
  expect(await Publication.countDocuments()).toBe(0);
  expect(await Notice.countDocuments({ action: "Results published" })).toBe(0);
});

it("J08 uses latest assigned submitted scores, excludes drafts and unranked teams, and keeps public projection private", async () => {
  const { entries: [entry, excluded] } = await fixture({ teams: 2, absent: [1] });
  await evaluateAll([entry], [scores(90, 80, 70)]);
  await evaluation("j1", entry, scores(93, 83, 73)).expect(201);
  await draft("j2", entry, scores(0)).expect(200);
  const token = randomUUID();
  const first = (await publish("T", "owner", token).expect(201)).body;
  expect(first.rows).toEqual([{ teamName: "Team 1", rank: 1, score: "82.00" }]);
  expect((await publish("T", "owner", token).expect(201)).body).toEqual(first);
  expect((await publicView("T", 1).expect(200)).body.rows).toEqual(first.rows);
  expect((await browser(app).get("/api/results").expect(200)).body.items).toEqual([{ code: "T", title: "T Design" }]);
  expect((await member("px", entry).expect(200)).body.ranking).toMatchObject({ rank: 1, score: "82.00",
    averages: { design: "91.00", execution: "81.00", impact: "71.00" } });
  expect((await member("q", excluded).expect(200)).body).toMatchObject({ ranking: null, eligibility: { qualified: false } });
  await member("q", entry).expect(404);
  await draft("j2", entry, { design: 80 }).expect(409);
  await evaluation("j1", entry, scores(99)).expect(409);
  expect(await Notice.countDocuments({ action: "Results published" })).toBe(3);
});

it("J09 concurrent publication and revision has a consistent current ranking and one publication", async () => {
  const { entries: [entry] } = await fixture();
  await evaluateAll([entry]);
  const [published, revised, repeat] = await Promise.all([publish(), evaluation("j1", entry, scores(100)), publish()]);
  expect([published.status, repeat.status].sort()).toEqual([201, 409]);
  const current = (await publicView().expect(200)).body.rows[0];
  expect(current.score).toBe(revised.status === 201 ? "80.00" : "70.00");
  expect(await Publication.countDocuments()).toBe(1);
  expect(await Notice.countDocuments({ action: "Results published" })).toBe(3);
});

it("A01 checks captain, published rank, grounds and unique criterion; same-second duplicate requests cannot persist", async () => {
  const { entries: [first, excluded] } = await fixture({ teams: 2, absent: [1] });
  await appeal("p", first).expect(409);
  await evaluateAll([first]); await publish().expect(201);
  await appeal("px", first).expect(403);
  await appeal("r", first).expect(404);
  await appeal("q", excluded).expect(409);
  for (const input of [{ criterion: "invalid", grounds: "reason" }, { criterion: ["design", "impact"], grounds: "reason" },
    { criterion: "design", grounds: "  " }, { criterion: "design", grounds: "reason", other: "execution" }]) {
    await appeal("p", first, input).expect(400);
  }
  expect(await outcomes(appeal("p", first), appeal("p", first))).toEqual([201, 409]);
  expect(await Appeal.countDocuments()).toBe(1);
});

it("A02 includes first minute, excludes exact 18-hour deadline, and never resets the clock after acceptance", async () => {
  const { entries } = await fixture({ teams: 3 });
  await evaluateAll(entries); await publish().expect(201);
  const atOpening = (await appeal("p", entries[0]).expect(201)).body;
  expect(atOpening.minute).toBe(now);
  await advance(60).expect(200);
  await rule(atOpening._id, accepted(1, 100)).expect(200);
  await advance(1079).expect(200);
  const timely = (await appeal("q", entries[1], { criterion: "execution", grounds: "Check" }).expect(201)).body;
  expect(timely.minute).toBe(now + 1079);
  await advance(1080).expect(200);
  await appeal("r", entries[2], { criterion: "impact", grounds: "Check" }).expect(409);
  await advance(1081).expect(200);
  await appeal("r", entries[2]).expect(409);
  await rule(timely._id, rejected(2)).expect(200);
  expect((await member("r", entries[2])).body.deadline).toBe(now + 1080);
});

it("A03 rejects unauthorized, invalid, equal-score, stale and repeated rulings and preserves cumulative certified effects", async () => {
  const { entries } = await fixture({ teams: 3 });
  await evaluateAll(entries); await publish().expect(201);
  const first = (await appeal("p", entries[0]).expect(201)).body;
  const second = (await appeal("q", entries[1], { criterion: "impact", grounds: "Reconsider" }).expect(201)).body;
  await rule(first._id, accepted(1, 0), undefined, "owner").expect(403);
  for (const invalid of [-1, 101, 1.5, 70]) await rule(first._id, accepted(1, invalid)).expect(400);
  await rule(first._id, { ...accepted(1, 0), reasons: "" }).expect(400);
  const old = (await publicView("T", 1).expect(200)).body.rows;
  const firstResult = (await rule(first._id, accepted(1, 0)).expect(200)).body;
  expect(firstResult.ruling).toMatchObject({ actor: actor("admin").id, minute: now, reviewedVersion: 1, resultingVersion: 2, certifiedScore: 0 });
  const stale = (await rule(second._id, accepted(1, 100)).expect(409)).body;
  expect(stale.details).toEqual({ code: "STALE_REVIEW", currentVersion: 2 });
  expect((await Appeal.findById(second._id)).ruling).toBeUndefined();
  const token = randomUUID();
  const decision = (await rule(second._id, accepted(2, 100), token).expect(200)).body;
  expect((await rule(second._id, accepted(2, 100), token).expect(200)).body).toEqual(decision);
  await rule(second._id, rejected(3), token).expect(409);
  await rule(second._id, rejected(3)).expect(409);
  expect((await member("p", entries[0])).body.ranking.averages.design).toBe("0.00");
  expect((await member("q", entries[1])).body.ranking.averages.impact).toBe("100.00");
  expect((await publicView("T", 1).expect(200)).body.rows).toEqual(old);
  expect(await Publication.countDocuments()).toBe(3);
  expect(await Evaluation.countDocuments()).toBe(9);
  expect((await Evaluation.findOne({ entry: entries[0].id })).scores.design).toBe(70);
  const audit = (await client("admin").get("/api/admin/audit").query({ event: "T", action: "Appeal accepted" })).body.items;
  expect(audit).toHaveLength(2);
  expect(audit[0]).toMatchObject({ actorName: "admin", minute: now, before: { version: 2 }, after: { version: 3 } });
  await client("q").get("/api/admin/audit").expect(403);
});

it("A04 sends acceptance notices for score and rank changes only, rejection only to appellant", async () => {
  const { entries } = await fixture({ teams: 3 });
  await evaluateAll(entries); await publish().expect(201);
  const first = (await appeal("p", entries[0]).expect(201)).body;
  const second = (await appeal("r", entries[2]).expect(201)).body;
  const token = randomUUID();
  await rule(first._id, accepted(1, 90), token).expect(200);
  await rule(first._id, accepted(1, 90), token).expect(200);
  expect((await Notice.find({ appeal: first._id })).map(n => String(n.recipient)).sort())
    .toEqual(["p", "px", "py"].map(name => actor(name).id).sort());
  await rule(second._id, rejected(2)).expect(200);
  expect(await Publication.countDocuments()).toBe(2);
  expect((await Notice.find({ appeal: second._id })).map(n => String(n.recipient))).toEqual([actor("r").id]);
});

it("A05 races two accepted appeals and a conflicting second ruling without overwriting history", async () => {
  const { entries } = await fixture({ teams: 3 });
  await evaluateAll(entries); await publish().expect(201);
  const a = (await appeal("p", entries[0]).expect(201)).body;
  const b = (await appeal("q", entries[1]).expect(201)).body;
  const c = (await appeal("r", entries[2]).expect(201)).body;
  expect(await outcomes(rule(a._id, accepted(1, 0)), rule(b._id, accepted(1, 100)))).toEqual([200, 409]);
  expect(await Publication.countDocuments()).toBe(2);
  expect(await Appeal.countDocuments({ ruling: { $exists: true } })).toBe(1);
  const [left, right] = await Promise.all([rule(c._id, rejected(2)), rule(c._id, accepted(2, 100))]);
  expect([left.status, right.status].sort()).toEqual([200, 409]);
  expect(await Appeal.countDocuments({ ruling: { $exists: true } })).toBe(2);
});

it("A06 rank-only changes notify the displaced teams but not an unchanged team", async () => {
  const { entries } = await fixture({ teams: 3 });
  await evaluateAll(entries); await publish().expect(201);
  const a = (await appeal("q", entries[1]).expect(201)).body;
  await rule(a._id, accepted(1, 100)).expect(200);
  const noticeRecipients = (await Notice.find({ appeal: a._id })).map(n => String(n.recipient)).sort();
  expect(noticeRecipients).toEqual(["p", "px", "py", "q", "qx", "qy"].map(name => actor(name).id).sort());
  expect((await member("p", entries[0])).body.ranking).toMatchObject({ rank: 2, score: "70.00" });
});

it("J10 blocks publication and reports the affected record if original submission order is unavailable", async () => {
  const { entries: [entry] } = await fixture();
  await evaluateAll([entry]);
  await Entry.collection.updateOne({ _id: entry._id }, { $unset: { sequence: 1 } });
  const result = (await publish().expect(409)).body;
  expect(result.details).toEqual({ code: "MISSING_SUBMISSION_ORDER", entries: [entry.id] });
  expect(await Publication.countDocuments()).toBe(0);
});

it("J11 reverses publication and ruling atomically if notice insertion fails", async () => {
  const { entries: [entry] } = await fixture();
  await evaluateAll([entry]);
  const fail = () => vi.spyOn(Notice, "insertMany").mockRejectedValueOnce(new Error("Intentional local notice test failure"));
  let mock = fail();
  try { await publish().expect(500); } finally { mock.mockRestore(); }
  expect(await Publication.countDocuments()).toBe(0);
  await publish().expect(201);
  const submitted = (await appeal("p", entry).expect(201)).body;
  mock = fail();
  try { await rule(submitted._id, accepted(1, 100)).expect(500); } finally { mock.mockRestore(); }
  expect((await Appeal.findById(submitted._id)).ruling).toBeUndefined();
  expect(await Publication.countDocuments()).toBe(1);
  expect(await Notice.countDocuments({ action: "Appeal accepted" })).toBe(0);
  await rule(submitted._id, accepted(1, 100)).expect(200);
});

it("A07 replays an identical appeal submission but blocks distinct later attempts", async () => {
  const { entries: [entry] } = await fixture();
  await evaluateAll([entry]); await publish().expect(201);
  const token = randomUUID();
  const body = { criterion: "impact", grounds: "Verify the original evaluation." };
  const first = (await appeal("p", entry, body, token).expect(201)).body;
  expect((await appeal("p", entry, body, token).expect(201)).body).toEqual(first);
  await appeal("p", entry, { ...body, criterion: "execution" }, token).expect(409);
  await appeal("p", entry, body).expect(409);
  await publicView("T", "1.5").expect(400);
  await publicView("T", 10).expect(404);
});
