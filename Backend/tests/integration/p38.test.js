import { beforeAll, afterAll, beforeEach, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { testConfig } from "../helpers/testConfig.js";
import { browser, signedInAs } from "../helpers/accounts.js";
import { connectTestDatabase, disconnectTestDatabase } from "../helpers/testDatabase.js";
import Event from "../../models/organizer/Event.js";
import Festival from "../../models/admin/Festival.js";
import Entry from "../../models/participant/Entry.js";
import { Team, Invitation, Notice } from "../../models/participant/teams.js";
import { advanceClock } from "../../services/festivalWrites.js";

const app = createApp({ config: testConfig });
const accounts = [];
const client = i => accounts[i].client;
const id = i => accounts[i].user.id;
const email = i => accounts[i].user.email;
const base = "/api/participant/teams";
const entries = "/api/participant/entries";
const owner = "/api/organizer/events/T/entries";
const request = code => "/api/participant/events/" + code + "/entries";
const post = (i, path, body = {}) => client(i).post(path).send(body);
const view = async i => (await client(i).get(base).expect(200)).body;
const history = async i => (await client(i).get(entries).expect(200)).body;
const create = async (i, code = "T") => (await post(i, base, { name: "Team " + i, code }).expect(201)).body._id;
const action = (i, team, op, body) => post(i, base + "/" + team + "/" + op, body);
const invite = async (i, team, j) => (await action(i, team, "invite", { email: email(j) }).expect(200)).body._id;
const reply = (i, key, op) => post(i, base + "/invitations/" + key + "/" + op);
const join = async (team, i) => reply(i, await invite(0, team, i), "accept").expect(200);
const enter = async (i, code, body) => (await post(i, request(code), body).expect(201)).body;
const drop = (i, e, body) => post(i, "/api/entries/" + e._id + "/withdraw", body);
const race = async (...requests) => (await Promise.all(requests)).map(r => r.status).sort();
const transfer = (team, j) => action(0, team, "transfer", { member: id(j) });
let team;
beforeAll(async () => {
  await connectTestDatabase();
  for (const [i, role] of ["Participant", "Participant", "Participant", "Participant", "Organizer", "Judge", "Administrator"].entries()) {
    accounts.push(await signedInAs(app, role, { name: "Person " + i, email: "p38-" + i + "@example.com" }));
  }
});
afterAll(disconnectTestDatabase);
beforeEach(async () => {
  for (const model of [Notice, Invitation, Team, Entry, Event, Festival]) await model.deleteMany({});
  await Festival.create({ title: "P38", firstDate: "2027-05-10", clockMinute: 100 });
  for (const code of ["W", "T", "U", "D"]) await Event.create({
    code, title: "Event " + code, description: code, format: code === "W" ? "Workshop" : "Competition",
    capacity: 1, fee: 0, ownerId: id(4), openingMinute: 100, closingMinute: code === "U" ? 120 : 110, published: code !== "D",
  });
  team = await create(0);
});

it.each([
  ["S01", "visitor cannot read rosters", -1, base, 401],
  ["S02", "visitor cannot inspect claims", -1, owner, 401],
  ["S03", "organizer cannot read personal registration ledger", 4, entries, 403],
  ["S04", "judge cannot inspect an event queue", 5, owner, 403],
  ["S05", "administrator cannot read participant notices", 6, base, 403],
  ["S06", "participant cannot read organizer reports", 1, owner, 403],
])("%s %s", async (_, __, i, path, expected) => {
  const res = await (i < 0 ? browser(app) : client(i)).get(path).expect(expected);
  expect(res.body).not.toHaveProperty("entries");
  expect(res.body).not.toHaveProperty("teams");
});

it("S07 rejects a cross-origin captain mutation even with cookie", async () => {
  await client(0).agent.post(base + "/" + team + "/invite").set("Origin", "https://invalid.example")
    .set("X-Requested-With", "XMLHttpRequest").send({ email: email(1) }).expect(403);
  expect(await Invitation.countDocuments()).toBe(0);
});
it("S08 rejects a withdrawal without the CSRF header", async () => {
  const entry = await enter(0, "W");
  await client(0).agent.post("/api/entries/" + entry._id + "/withdraw").expect(403);
  expect((await history(0)).remainingAllowance).toBe(3);
});
it("S09 ignores forged workshop identity, status and submission time", async () => {
  const e = await enter(0, "W", { members: [id(1)], status: "Waiting", submittedMinute: -1 });
  expect(e).toMatchObject({ members: [id(0)], status: "Confirmed", submittedMinute: 100 });
});
it("S10 does not accept object operators as invite addresses", async () => {
  await action(0, team, "invite", { email: { $ne: null } }).expect(400);
  expect(await Notice.countDocuments()).toBe(0);
});
it("S11 rejects a malformed registration identifier", async () => {
  await post(0, request("T"), { teamId: { $gt: "" } }).expect(400);
  expect(await Entry.countDocuments()).toBe(0);
});
it("S12 denies use of another competition's roster", async () => {
  await join(team, 1); await join(team, 2);
  await post(0, request("U"), { teamId: team }).expect(403);
  expect((await Team.findById(team)).status).toBe("Unregistered");
});
it("S13 does not let a stranger withdraw a workshop confirmation", async () => {
  const e = await enter(0, "W");
  await drop(1, e).expect(403);
  expect(await Notice.countDocuments()).toBe(1);
});
it("S14 judge cannot respond to a participant's invitation", async () => {
  const key = await invite(0, team, 1);
  await reply(5, key, "accept").expect(403);
  expect((await Invitation.findById(key)).outcome).toBe("Pending");
});
it("S15 unrelated participant receives no invitation history or notices", async () => {
  await invite(0, team, 1);
  expect(await view(2)).toMatchObject({ teams: [], received: [], sent: [], notices: [], unread: 0 });
});
it("S16 no password or session fields in participant projections", async () => {
  await join(team, 1);
  await enter(1, "W");
  expect(JSON.stringify([await view(1), await history(1)])).not.toMatch(/passwordHash|tokenHash|sessionId/i);
});

it("T01 normalizes mixed-case participant email", async () => {
  await action(0, team, "invite", { email: " " + email(1).toUpperCase() + " " }).expect(200);
  expect((await view(1)).received[0].sender.email).toBe(email(0));
});
it("T02 refuses unknown accounts without creating a pending record", async () => {
  await action(0, team, "invite", { email: "absent@example.com" }).expect(404);
  expect((await view(0)).teams[0].pending).toEqual([]);
});
it("T03 creating a team cannot inject an accepted member or captain", async () => {
  const result = await post(1, base, { code: "U", name: "New", captain: id(0), members: [id(2)] }).expect(201);
  expect(result.body).toMatchObject({ captain: id(1), members: [id(1)] });
});
it("T04 simultaneous invitations generate only one recipient notice", async () => {
  const send = () => action(0, team, "invite", { email: email(1) });
  expect(await race(send(), send())).toEqual([200, 409]);
  expect((await view(1)).unread).toBe(1);
});
it("T05 accept versus revoke cannot create contradictory outcomes", async () => {
  const key = await invite(0, team, 1);
  expect(await race(reply(1, key, "accept"), reply(0, key, "revoke"))).toEqual([200, 409]);
  const data = await view(1);
  expect(data.teams.length).toBe(data.received[0].outcome === "Accepted" ? 1 : 0);
  expect(await Notice.countDocuments()).toBe(2);
});
it("T06 forming versus accepting cannot double enroll", async () => {
  const key = await invite(0, team, 1);
  const [formed, accepted] = await Promise.all([post(1, base, { code: "T", name: "Own" }), reply(1, key, "accept")]);
  const data = await view(1);
  expect(data.teams).toHaveLength(1);
  if (formed.status === 201) {
    expect(accepted.status).toBe(409);
    expect(data.received[0].outcome).toBe("Expired");
    expect(data.teams[0]._id).toBe(formed.body._id);
  } else {
    expect([formed.status, accepted.status]).toEqual([409, 200]);
    expect(data.received[0].outcome).toBe("Accepted");
    expect(data.teams[0]._id).toBe(team);
  }
});
it("T07 transfer preserves original sender and redirects response notice", async () => {
  await join(team, 1);
  const key = await invite(0, team, 2);
  await transfer(team, 1).expect(200);
  await reply(2, key, "decline").expect(200);
  expect((await view(2)).received[0].sender._id).toBe(id(0));
  expect((await view(1)).notices[0].action).toBe("Declined");
});
it("T08 former captain loses revoke authority immediately", async () => {
  await join(team, 1);
  const key = await invite(0, team, 2);
  await transfer(team, 1).expect(200);
  await reply(0, key, "revoke").expect(403);
  await reply(1, key, "revoke").expect(200);
  expect((await view(2)).received[0].outcome).toBe("Revoked");
});
it("T09 self-transfer is rejected without revision change", async () => {
  const before = (await Festival.findOne()).revision;
  await transfer(team, 0).expect(409);
  expect((await Festival.findOne()).revision).toBe(before);
});
it("T10 departing member can form another team without losing prior acceptance", async () => {
  await join(team, 1);
  await action(1, team, "leave").expect(200);
  const next = await create(1);
  const data = await view(1);
  expect(data.teams[0]._id).toBe(next);
  expect(data.received[0].outcome).toBe("Accepted");
});
it("T11 invitations consume neither allowance nor queue positions", async () => {
  await invite(0, team, 1);
  expect((await history(1)).remainingAllowance).toBe(4);
  expect((await client(4).get(owner)).body).toMatchObject({ occupancy: 0, vacancies: 1, queueSize: 0 });
});
it("T12 recipient can accept independent competitions", async () => {
  const second = await create(0, "U");
  const key = await invite(0, second, 1);
  await join(team, 1);
  await reply(1, key, "accept").expect(200);
  expect((await view(1)).teams.map(t => t.code).sort()).toEqual(["T", "U"]);
});
it("T13 acceptance after expiry cannot notify captain", async () => {
  const key = await invite(0, team, 1);
  await advanceClock(110);
  await reply(1, key, "accept").expect(409);
  expect((await view(0)).unread).toBe(0);
});
it("T14 crossing one close leaves later invitations open", async () => {
  await invite(0, team, 1);
  await invite(0, await create(0, "U"), 1);
  await advanceClock(115);
  expect((await view(1)).received.map(i => [i.code, i.outcome])).toEqual([["U", "Pending"], ["T", "Expired"]]);
});
it("T15 final minute before closing permits a roster change", async () => {
  await advanceClock(109);
  await join(team, 1);
  expect((await view(1)).received[0].resolvedMinute).toBe(109);
});
it("T16 closing blocks captain transfer even on unregistered team", async () => {
  await join(team, 1);
  await advanceClock(110);
  await transfer(team, 1).expect(409);
  expect((await view(1)).teams[0].captain).toBe(id(0));
});

it("R01 participant catalogue excludes drafts and contains current team eligibility", async () => {
  const data = await history(0);
  expect(data.events.map(e => e.code)).toEqual(["T", "U", "W"]);
  expect(data.events[0]).toMatchObject({ team: { captain: id(0), members: [id(0)] }, format: "Competition", state: "Open" });
});
it("R02 participant status and queue are isolated from another person's history", async () => {
  await enter(0, "W"); await enter(1, "W");
  const data = await history(2);
  expect(data.history).toEqual([]);
  expect(data.events.find(e => e.code === "W")).toMatchObject({ vacancies: 0, queueSize: 1, status: "Unregistered" });
});
it("R03 closing versus registration has only valid serial outcomes", async () => {
  const [response] = await Promise.all([post(1, request("W")), advanceClock(110)]);
  expect([201, 409]).toContain(response.status);
  expect((await history(1)).confirmations.length).toBe(response.status === 201 ? 1 : 0);
  expect((await history(1)).events.find(e => e.code === "W").state).toBe("Closed");
});
it("R04 duplicate waiting submission preserves sequence and notices", async () => {
  await enter(0, "W");
  const e = await enter(1, "W");
  await post(1, request("W")).expect(409);
  expect((await history(1)).history[0].sequence).toBe(e.sequence);
  expect((await view(1)).unread).toBe(1);
});
it("R05 withdrawal of a waiting entrant releases no occupied place", async () => {
  await enter(0, "W");
  await drop(1, await enter(1, "W")).expect(200);
  await enter(2, "W");
  expect((await history(2)).history[0].status).toBe("Waiting");
  expect((await history(0)).remainingAllowance).toBe(3);
});
it("R06 expired waiter retains submission without confirmation time", async () => {
  await enter(0, "W");
  const waiting = await enter(1, "W");
  await advanceClock(115);
  const record = (await history(1)).history[0];
  expect(record).toMatchObject({ status: "Expired", submittedMinute: waiting.submittedMinute, _id: waiting._id });
  expect(record.confirmedMinute).toBeUndefined();
});
it("R07 owner sees closed event totals and cannot withdraw after closing", async () => {
  const e = await enter(0, "W");
  await advanceClock(110);
  await drop(4, e, { reason: "Late" }).expect(409);
  expect((await client(4).get("/api/organizer/events/W/entries")).body).toMatchObject({ state: "Closed", occupancy: 1 });
});
it("R08 simultaneous captain submissions create one roster snapshot and one notice each", async () => {
  await join(team, 1); await join(team, 2);
  const submit = () => post(0, request("T"), { teamId: team });
  expect(await race(submit(), submit())).toEqual([201, 409]);
  expect(await Entry.countDocuments()).toBe(1);
  expect(await Notice.countDocuments({ action: "Confirmed" })).toBe(3);
});
it("R09 roster departure racing submission cannot split an active team", async () => {
  await join(team, 1); await join(team, 2);
  expect(await race(action(2, team, "leave"), post(0, request("T"), { teamId: team })))
    .toSatisfy(values => values[1] === 409 && [200, 201].includes(values[0]));
  const stored = await Team.findById(team);
  expect(stored.members.length).toBe(stored.status === "Confirmed" ? 3 : 2);
  expect(await Entry.countDocuments()).toBe(stored.status === "Confirmed" ? 1 : 0);
});
it("R10 re-reading one notice cannot clear another", async () => {
  await enter(0, "W"); await invite(0, team, 1);
  await enter(1, "W");
  const key = (await view(1)).notices[0]._id;
  for (let i = 0; i < 2; i++) await client(1).patch(base + "/notices/" + key + "/read").expect(200);
  expect((await view(1)).unread).toBe(1);
});
it("R11 owner withdrawal reason is retained on both history and notice", async () => {
  const e = await enter(0, "W");
  await drop(4, e, { reason: "  Safety  " }).expect(200);
  expect((await history(0)).history[0].reason).toBe("Safety");
  expect((await view(0)).notices[0]).toMatchObject({ reason: "Safety", action: "Withdrawn", entry: e._id });
});
it("R12 participant cannot mark another entrant's decision read", async () => {
  await enter(0, "W");
  const key = (await view(0)).notices[0]._id;
  await client(1).patch(base + "/notices/" + key + "/read").expect(404);
  expect((await view(0)).unread).toBe(1);
});
