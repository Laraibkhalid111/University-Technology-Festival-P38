import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { submit } from "../../services/entries.js";
import { createApp } from "../../app.js";
import { testConfig } from "../helpers/testConfig.js";
import { signedInAs, browser } from "../helpers/accounts.js";
import { connectTestDatabase, disconnectTestDatabase } from "../helpers/testDatabase.js";
import Festival from "../../models/admin/Festival.js";
import Event from "../../models/organizer/Event.js";
import Entry from "../../models/participant/Entry.js";
import { Team, Invitation, Notice } from "../../models/participant/teams.js";
import { parseFestivalDateTime } from "../../utils/clock.js";

const app = createApp({ config: testConfig });
const people = [];
const now = parseFestivalDateTime("2027-05-01T09:00");
const client = i => people[i].client;
const uid = i => people[i].user._id;
const request = (i, code, teamId) => client(i).post("/api/participant/events/" + code + "/entries").send({ teamId });
const enter = async (...args) => (await request(...args).expect(201)).body;
const withdraw = (i, entry, reason) => client(i).post("/api/entries/" + entry._id + "/withdraw").send({ reason });
const inspect = (code, i = 8) => client(i).get("/api/organizer/events/" + code + "/entries");
const report = async code => (await inspect(code).expect(200)).body;
const mine = async i => (await client(i).get("/api/participant/entries").expect(200)).body;
const advance = time => client(10).post("/api/admin/festival/advance-clock").send({ clock: "2027-05-01T" + time }).expect(200);
const statuses = async (...requests) => (await Promise.all(requests)).map(r => r.status).sort();

beforeAll(async () => {
  await connectTestDatabase();
  for (let i = 0; i <= 10; i++) {
    people.push(await signedInAs(app, i < 8 ? "Participant" : i === 10 ? "Administrator" : "Organizer",
      { email: "entry" + i + "@example.com", ...(i < 8 ? { division: "BACAAABC"[i] } : {}) }));
  }
});
afterAll(disconnectTestDatabase);
beforeEach(async () => {
  for (const model of [Entry, Team, Invitation, Notice, Event, Festival]) await model.deleteMany({});
  await Festival.create({ title: "Festival", firstDate: "2027-05-10", clockMinute: now, datesLocked: true });
});

async function event(code, capacity = 1, format = "Workshop", close = 60, extra = {}) {
  return Event.create({ code, title: code, description: code, capacity, format, fee: 0, published: true,
    ownerId: uid(8), openingMinute: now, closingMinute: now + close, ...extra });
}
async function roster(code, members) {
  const competition = await Event.findOne({ code });
  const team = new Team({ event: competition._id, code, name: "Team " + members[0],
    captain: uid(members[0]), members: members.map(uid) });
  // Deliberately corrupt fixture exercises defensive registration validation.
  if (members.length === 6) await Team.collection.insertOne(team.toObject());
  else await team.save();
  return team.id;
}
async function reserve(i, count, close = 60) {
  const entries = [];
  for (let j = 0; j < count; j++) {
    const code = "R" + i + j;
    await event(code, 1, "Workshop", close);
    entries.push(await enter(i, code));
  }
  return entries;
}
const teamAction = (i, team, action, body = {}) => client(i).post("/api/participant/teams/" + team + "/" + action).send(body);

it("handles eight simultaneous applicants and settles all released places in priority order", async () => {
  await event("BURST", 3);
  const receipts = await Promise.all(Array.from({ length: 8 }, (_, i) => enter(i, "BURST")));
  const confirmed = receipts.filter(entry => entry.status === "Confirmed");
  expect(confirmed).toHaveLength(3);
  const before = await report("BURST");
  expect(before.queueSize).toBe(5);
  const rank = division => ["A", "C", "B"].indexOf(division);
  const waiting = receipts.filter(entry => entry.status === "Waiting").sort((a, b) =>
    rank(a.division) - rank(b.division) || a.sequence - b.sequence);
  expect(before.claims.map(entry => entry._id)).toEqual(waiting.map(entry => entry._id));
  await Promise.all(confirmed.map(entry => withdraw(8, entry, "Capacity test").expect(200)));
  const after = await report("BURST");
  expect(after.occupancy).toBe(3);
  expect(after.claims.map(entry => entry._id)).toEqual(waiting.slice(3).map(entry => entry._id));
  expect(after.entries.filter(entry => entry.status === "Confirmed").map(entry => entry._id).sort())
    .toEqual(waiting.slice(0, 3).map(entry => entry._id).sort());
  expect(await Notice.countDocuments({ code: "BURST" })).toBe(14);
});

it("accepts a four-person team at the opening minute and rejects withdrawal at the exact closing minute", async () => {
  await event("EDGE", 1, "Competition", 1);
  const team = await roster("EDGE", [0, 1, 2, 3]);
  const entry = await enter(0, "EDGE", team);
  expect(entry.status).toBe("Confirmed");
  expect(entry.confirmedMinute).toBe(now);
  await advance("09:01");
  await withdraw(0, entry).expect(409);
  await withdraw(8, entry, "At closing time").expect(409);
  expect((await report("EDGE")).occupancy).toBe(1);
  expect(await Notice.countDocuments({ code: "EDGE" })).toBe(4);
  for (const member of [0, 1, 2, 3]) expect((await mine(member)).remainingAllowance).toBe(3);
});

it("rejects unauthenticated, wrong-role, draft, future and closed requests without effects", async () => {
  await event("D", 1, "Workshop", 60, { published: false });
  await event("U", 1, "Workshop", 60, { openingMinute: now + 1 });
  await event("C", 1, "Workshop", 0);
  await event("W");
  await browser(app).post("/api/participant/events/W/entries").expect(401);
  for (const code of ["D", "U", "C"]) await request(1, code).expect(409);
  await request(8, "W").expect(403);
  await request(1, "W", String(uid(1))).expect(400);
  await inspect("W", 1).expect(403);
  await inspect("W", 9).expect(404);
  expect((await Festival.findOne()).revision).toBe(0);
  expect(await Entry.countDocuments()).toBe(0);
  expect(await Notice.countDocuments()).toBe(0);
});

it.each([2, 3, 5, 6])("validates a %i-person roster, captain and one-place cost", async size => {
  await event("T", 2, "Competition");
  const team = await roster("T", Array.from({ length: size }, (_, i) => i));
  await request(1, "T", team).expect(403);
  await request(0, "T").expect(400);
  if (size === 2 || size === 6) {
    await request(0, "T", team).expect(409);
    expect(await Notice.countDocuments()).toBe(0);
    return;
  }
  await teamAction(0, team, "invite", { email: people[7].user.email }).expect(200);
  const entry = await enter(0, "T", team);
  expect(entry.members).toHaveLength(size);
  expect(entry.division).toBe("B");
  expect(await report("T")).toMatchObject({ capacity: 2, occupancy: 1, vacancies: 1 });
  await request(0, "T", team).expect(409);
  await teamAction(1, team, "leave").expect(409);
  await teamAction(0, team, "transfer", { member: uid(1) }).expect(409);
  expect((await Invitation.findOne()).outcome).toBe("Expired");
  expect(await Notice.countDocuments({ entry: entry._id, action: "Confirmed" })).toBe(size);
  expect((await mine(1)).remainingAllowance).toBe(3);
});

it("preserves original roster and captain, restricts withdrawals and notifies each member once", async () => {
  await event("T", 1, "Competition");
  const team = await roster("T", [0, 1, 2]);
  const original = await enter(0, "T", team);
  await withdraw(1, original).expect(403);
  await withdraw(9, original, "Other owner").expect(403);
  await withdraw(8, original, " ").expect(400);
  await withdraw(10, original).expect(403);
  expect(await Notice.countDocuments()).toBe(3);
  await withdraw(8, original, "Venue change").expect(200);
  await withdraw(8, original, "Again").expect(409);
  expect(await Notice.countDocuments({ reason: "Venue change" })).toBe(3);
  await teamAction(0, team, "transfer", { member: uid(1) }).expect(200);
  await teamAction(0, team, "leave").expect(200);
  const history = (await mine(0)).history[0];
  expect(history.members.map(m => m._id)).toEqual(original.members);
  expect(history).toMatchObject({ captain: String(uid(0)), status: "Withdrawn", confirmedMinute: now });
  expect((await mine(0)).remainingAllowance).toBe(4);
});

it("orders A,C,B then same-minute sequence; re-entry loses priority and promotion retains identity", async () => {
  await event("W");
  const holder = await enter(7, "W");
  const b = await enter(0, "W"), c = await enter(2, "W");
  const a = await enter(1, "W"), next = await enter(3, "W");
  await withdraw(1, a).expect(200);
  const fresh = await enter(1, "W");
  expect(fresh._id).not.toBe(a._id);
  expect((await report("W")).claims.map(e => e._id)).toEqual([next, fresh, c, b].map(e => e._id));
  await advance("09:03");
  await withdraw(7, holder).expect(200);
  expect((await mine(3)).confirmations[0]).toMatchObject({ _id: next._id, submittedMinute: now, confirmedMinute: now + 3 });
  expect((await enter(4, "W")).status).toBe("Waiting");
  expect((await mine(4)).events[0]).toMatchObject({ vacancies: 0, queueSize: 4, status: "Waiting" });
  expect(await Notice.countDocuments({ entry: next._id, action: "Promoted" })).toBe(1);
});

it("counts closed workshops and teams; exposes all blockers, unlocks on waiting withdrawal", async () => {
  await reserve(1, 3, 2);
  await reserve(2, 3, 2);
  await event("FIRST", 1, "Competition", 2);
  await enter(0, "FIRST", await roster("FIRST", [0, 1, 2]));
  await advance("09:02");
  await event("T", 1, "Competition");
  const team = await roster("T", [3, 1, 2]);
  await request(3, "T", team).expect(409);
  expect((await Team.findById(team)).status).toBe("Unregistered");
  await enter(4, "T", await roster("T", [4, 5, 6]));
  const waiting = await enter(3, "T", team);
  expect(waiting.status).toBe("Waiting");
  expect((await report("T")).claims[0].blockers.map(m => m._id)).toEqual([String(uid(1)), String(uid(2))]);
  expect((await mine(1)).remainingAllowance).toBe(0);
  expect((await mine(3)).remainingAllowance).toBe(4);
  await withdraw(3, waiting).expect(200);
  expect((await Team.findById(team)).status).toBe("Unregistered");
  expect(await report("T")).toMatchObject({ occupancy: 1, queueSize: 0 });
});

it("settles an existing eligible vacancy before a new higher-division applicant", async () => {
  await event("W");
  const holder = await enter(2, "W");
  const waiting = await enter(0, "W");
  // Force an unsettled snapshot in the test database only; normal withdrawals settle immediately.
  await Entry.updateOne({ _id: holder._id }, { status: "Withdrawn" });
  expect((await enter(1, "W")).status).toBe("Waiting");
  expect((await mine(0)).confirmations[0]._id).toBe(waiting._id);
  expect(await report("W")).toMatchObject({ occupancy: 1, queueSize: 1 });
});

it("skips a blocked first claim without moving it or displacing the promoted entrant", async () => {
  const [release] = await reserve(1, 4);
  await event("W");
  const holder = await enter(0, "W");
  const first = await enter(1, "W"), second = await enter(2, "W");
  await enter(6, "W");
  await withdraw(0, holder).expect(200);
  expect((await report("W")).claims[0]._id).toBe(first._id);
  await withdraw(1, release).expect(200);
  expect((await mine(2)).confirmations[0]._id).toBe(second._id);
  await withdraw(2, second).expect(200);
  expect((await mine(1)).confirmations[0]._id).toBe(first._id);
});

it("settles vacancies globally by capacity then textual code and recomputes allowance", async () => {
  const releases = await reserve(1, 4);
  for (const code of ["A2", "A10", "Z"]) {
    await event(code, code === "Z" ? 2 : 1);
    if (code === "Z") await enter(3, code);
    const holder = await enter(0, code);
    await enter(1, code);
    await withdraw(0, holder).expect(200);
    expect((await report(code)).vacancies).toBe(1);
  }
  await withdraw(1, releases[0]).expect(200);
  expect((await report("Z")).occupancy).toBe(2);
  expect((await report("A10")).vacancies).toBe(1);
  await withdraw(1, releases[1]).expect(200);
  expect((await report("A10")).occupancy).toBe(1);
  expect((await report("A2")).claims[0].blockers).toHaveLength(1);
  expect((await mine(1)).remainingAllowance).toBe(0);
});

it("serializes concurrent last-place, duplicate, withdrawal and last-allowance requests", async () => {
  await event("W");
  expect(await statuses(request(0, "W"), request(1, "W"))).toEqual([201, 201]);
  expect(await report("W")).toMatchObject({ occupancy: 1, queueSize: 1 });
  const holder = await Entry.findOne({ status: "Confirmed" });
  expect(await statuses(withdraw(8, holder, "Change"), withdraw(8, holder, "Change"))).toEqual([200, 409]);
  expect(await Notice.countDocuments({ action: "Promoted" })).toBe(1);
  expect(await Notice.countDocuments({ action: "Withdrawn" })).toBe(1);
  await event("D", 2);
  expect(await statuses(request(4, "D"), request(4, "D"))).toEqual([201, 409]);
  await reserve(3, 3);
  await event("X");
  await event("Y");
  expect(await statuses(request(3, "X"), request(3, "Y"))).toEqual([201, 409]);
  expect((await mine(3)).confirmations).toHaveLength(4);
  expect(await Notice.countDocuments({ recipient: uid(3) })).toBe(4);
});

it("processes every crossed closing at its own minute, retaining confirmations and read state", async () => {
  await event("W", 1, "Workshop", 5);
  const holder = await enter(0, "W");
  await enter(1, "W");
  await event("T", 1, "Competition", 10);
  await enter(0, "T", await roster("T", [0, 1, 2]));
  const team = await roster("T", [3, 4, 5]);
  await teamAction(3, team, "invite", { email: people[6].user.email }).expect(200);
  const waiting = await enter(3, "T", team);
  await teamAction(4, team, "leave").expect(409);
  expect((await Invitation.findOne()).outcome).toBe("Expired");
  const other = await roster("T", [6]);
  await teamAction(6, other, "invite", { email: people[7].user.email }).expect(200);
  const notice = await Notice.findOne({ recipient: uid(4) });
  await client(4).patch("/api/participant/teams/notices/" + notice.id + "/read").expect(200);
  await advance("09:15");
  expect(await Notice.countDocuments({ action: "Expired", minute: now + 5 })).toBe(1);
  expect(await Notice.countDocuments({ action: "Expired", minute: now + 10, entry: waiting._id })).toBe(3);
  expect((await Invitation.findOne({ team: other })).resolvedMinute).toBe(now + 10);
  expect((await Team.findById(team)).status).toBe("Unregistered");
  expect((await mine(0)).confirmations).toHaveLength(2);
  expect((await client(4).get("/api/participant/teams")).body.unread).toBe(1);
  await withdraw(0, holder).expect(409);
  await teamAction(4, team, "leave").expect(409);
  await advance("09:16");
  expect(await Notice.countDocuments({ action: "Expired" })).toBe(4);
});

it("promotes a whole team, keeping the captain's priority, lock, ID and member notices", async () => {
  await event("T", 1, "Competition");
  const holder = await enter(0, "T", await roster("T", [0, 1, 2]));
  const team = await roster("T", [6, 3, 4]);
  const claim = await enter(6, "T", team);
  expect(claim.division).toBe("B");
  expect(await Notice.countDocuments({ entry: claim._id, action: "Waiting" })).toBe(3);
  await advance("09:04");
  await withdraw(0, holder).expect(200);
  expect((await Team.findById(team)).status).toBe("Confirmed");
  expect(await Notice.countDocuments({ entry: claim._id, action: "Promoted" })).toBe(3);
  for (const i of [6, 3, 4]) {
    expect((await mine(i)).confirmations[0]).toMatchObject({ _id: claim._id, confirmedMinute: now + 4, submittedMinute: now });
  }
  const fresh = await enter(0, "T", holder.team);
  expect(fresh.status).toBe("Waiting");
  expect(fresh._id).not.toBe(holder._id);
});

it("never partly confirms a team racing a workshop for a non-captain's last allowance", async () => {
  await reserve(1, 3);
  await event("W");
  await event("T", 1, "Competition");
  const team = await roster("T", [0, 1, 2]);
  expect(await statuses(request(0, "T", team), request(1, "W"))).toEqual([201, 409]);
  const won = (await report("T")).occupancy === 1;
  expect((await mine(1)).remainingAllowance).toBe(0);
  expect((await Team.findById(team)).status).toBe(won ? "Confirmed" : "Unregistered");
  expect(await Notice.countDocuments({ code: "T" })).toBe(won ? 3 : 0);
  expect((await mine(2)).remainingAllowance).toBe(won ? 3 : 4);
});

it("rolls back roster, invitation, revision and entry if notice insertion fails", async () => {
  await event("T", 1, "Competition");
  const team = await roster("T", [0, 1, 2]);
  await teamAction(0, team, "invite", { email: people[3].user.email }).expect(200);
  const revision = (await Festival.findOne()).revision;
  const failure = vi.spyOn(Notice, "insertMany").mockRejectedValueOnce(new Error("notice failure"));
  try {
    await expect(submit(people[0].user, "T", team)).rejects.toThrow("notice failure");
  } finally {
    failure.mockRestore();
  }
  expect((await Festival.findOne()).revision).toBe(revision);
  expect((await Team.findById(team)).status).toBe("Unregistered");
  expect((await Invitation.findOne()).outcome).toBe("Pending");
  expect(await Entry.countDocuments()).toBe(0);
  expect(await Notice.countDocuments()).toBe(1);
});
