import { beforeAll, afterAll, beforeEach, it, expect } from "vitest";
import { createApp } from "../../app.js";
import { testConfig } from "../helpers/testConfig.js";
import { signedInAs } from "../helpers/accounts.js";
import { connectTestDatabase, disconnectTestDatabase, reconnectTestDatabase } from "../helpers/testDatabase.js";
import Event from "../../models/organizer/Event.js";
import Festival from "../../models/admin/Festival.js";
import { Team, Invitation, Notice } from "../../models/participant/teams.js";
import { withFestivalTransaction } from "../../services/festivalWrites.js";
import { expireAtClose, setTeamStatus } from "../../services/teams.js";

const app = createApp({ config: testConfig });
const base = "/api/participant/teams";
const people = [];
const post = (i, path, body = {}) => people[i].client.post(base + path).send(body);
const create = (i, code = "A", name = "Orbit") => post(i, "", { code, name });
const invite = (i, team, j) => post(i, "/" + team + "/invite", { email: people[j].user.email });
const respond = (i, key, action = "accept") => post(i, "/invitations/" + key + "/" + action);
const view = async i => (await people[i].client.get(base).expect(200)).body;
const key = async request => (await request.expect(201)).body._id;
const send = async (i, team, j) => (await invite(i, team, j).expect(200)).body._id;

beforeAll(async () => {
  await connectTestDatabase();
  for (let i = 0; i < 8; i++) people.push(await signedInAs(app, i === 7 ? "Organizer" : "Participant",
    { email: "p" + i + "@example.com" }));
  await Festival.create({ title: "P38", firstDate: "2027-05-01", clockMinute: 100 });
  for (const code of ["A", "B", "D", "W", "C", "U"]) {
    await Event.create({ code, title: code, description: code, ownerId: people[7].user._id,
      format: code === "W" ? "Workshop" : "Competition", capacity: 1, fee: 0,
      published: code !== "D", openingMinute: code === "U" ? 101 : 90, closingMinute: code === "C" ? 100 : 110 });
  }
});
afterAll(disconnectTestDatabase);
beforeEach(async () => {
  for (const model of [Team, Invitation, Notice]) await model.deleteMany({});
  await Festival.updateOne({}, { clockMinute: 100 });
});

it("checks name, role, format, publication, clock and competition-specific membership", async () => {
  await create(0, "A", " ").expect(400);
  for (const code of ["W", "D", "C", "U", "X"]) await create(0, code).expect(409);
  await create(7).expect(403);
  await key(create(0));
  await create(0).expect(409);
  await key(create(0, "B"));
  const data = await view(0);
  expect(data.teams).toHaveLength(2);
  expect(data.teams[0]).toMatchObject({ captain: data.actor, members: [{ _id: data.actor }] });
});

it("restricts invitations, preserves outcomes, dates and recipient-only read state", async () => {
  const team = await key(create(0));
  await invite(1, team, 2).expect(403);
  await invite(0, team, 7).expect(404);
  await invite(0, team, 0).expect(409);
  const first = await send(0, team, 1);
  const revision = (await Festival.findOne()).revision;
  await invite(0, team, 1).expect(409);
  await respond(2, first).expect(403);
  await respond(2, first, "decline").expect(403);
  await respond(1, first, "revoke").expect(403);
  expect((await Festival.findOne()).revision).toBe(revision);
  expect((await view(0)).teams[0].pending).toHaveLength(1);
  await respond(1, first, "decline").expect(200);
  await respond(1, first, "decline").expect(409);
  const second = await send(0, team, 1);
  await respond(0, second, "revoke").expect(200);
  await respond(1, second).expect(409);
  const data = await view(1);
  expect(data.received.map(i => i.outcome)).toEqual(["Revoked", "Declined"]);
  expect(data.sent).toHaveLength(0);
  expect((await view(0)).sent).toEqual(data.received);
  expect((await view(0)).notices.map(n => n.action)).toEqual(["Declined"]);
  expect(data.unread).toBe(3);
  expect(data.notices[0]).toMatchObject({ action: "Revoked", teamName: "Orbit", code: "A", minute: 100 });
  const path = base + "/notices/" + data.notices[0]._id + "/read";
  await people[2].client.patch(path).expect(404);
  await people[1].client.patch(path).expect(200);
  await reconnectTestDatabase();
  expect((await view(1)).unread).toBe(2);
  expect(await Notice.countDocuments()).toBe(4);
});

it("expires only competing invitations on formation and concurrent joins", async () => {
  const a = await key(create(0)), b = await key(create(1)), c = await key(create(0, "B"));
  await send(0, a, 2);
  await send(0, c, 2);
  await key(create(2));
  expect((await view(2)).received.map(i => i.outcome)).toEqual(["Pending", "Expired"]);
  const x = await send(0, a, 3), y = await send(1, b, 3);
  const results = await Promise.all([respond(3, x), respond(3, y)]);
  expect(results.map(r => r.status).sort()).toEqual([200, 409]);
  expect((await view(3)).received.map(i => i.outcome).sort()).toEqual(["Accepted", "Expired"]);
  expect(await Notice.countDocuments({ action: "Accepted" })).toBe(1);
  expect((await view(3)).teams).toHaveLength(1);
  expect((await Promise.all([create(4), create(4)])).map(r => r.status).sort()).toEqual([201, 409]);
});

it("serializes the last roster slot including captain", async () => {
  const team = await key(create(0));
  for (const i of [1, 2, 3]) await respond(i, await send(0, team, i)).expect(200);
  const x = await send(0, team, 4), y = await send(0, team, 5);
  const results = await Promise.all([respond(4, x), respond(5, y)]);
  expect(results.map(r => r.status).sort()).toEqual([200, 409]);
  expect((await view(0)).teams[0].members).toHaveLength(5);
  expect((await view(0)).unread).toBe(4);
});

it.each(["Confirmed", "Waiting"])("locks %s teams and expires invitations through transaction hooks", async status => {
  const team = await key(create(0));
  await respond(1, await send(0, team, 1)).expect(200);
  await send(0, team, 2);
  const transfer = (i, j) => post(i, "/" + team + "/transfer", { member: people[j].user.id });
  const leave = i => post(i, "/" + team + "/leave");
  await leave(0).expect(409);
  await leave(2).expect(403);
  await transfer(1, 0).expect(403);
  await transfer(0, 2).expect(409);
  await withFestivalTransaction((f, s) => setTeamStatus(team, status, f.clockMinute, s));
  expect((await view(2)).received[0].outcome).toBe("Expired");
  await leave(1).expect(409);
  await transfer(0, 1).expect(409);
  await invite(0, team, 3).expect(409);
  await withFestivalTransaction((f, s) => setTeamStatus(team, "Unregistered", f.clockMinute, s));
  await transfer(0, 1).expect(200);
  await leave(0).expect(200);
  await send(1, team, 3);
  await Festival.updateOne({}, { clockMinute: 110 });
  await leave(1).expect(409);
  await invite(1, team, 4).expect(409);
  const teamDoc = await Team.findById(team);
  await withFestivalTransaction((f, s) => expireAtClose(teamDoc.event, f.clockMinute, s));
  expect((await view(3)).received[0].outcome).toBe("Expired");
});
