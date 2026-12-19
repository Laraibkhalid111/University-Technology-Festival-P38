import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { createApp } from "../app.js";
import User from "../models/admin/User.js";
import { localDatabaseOptions, localDatabaseUri } from "../utils/localDatabase.js";
import { hashPassword } from "../utils/passwords.js";
import { advanceClock, configureFestival } from "../services/festivalWrites.js";
import { createEvent, publishEvent } from "../services/eventWrites.js";
import { saveSchedule, saveVenue } from "../services/scheduling.js";
import { submit } from "../services/entries.js";
import { changeTeam } from "../services/teams.js";
import { changeAttendance } from "../services/attendance.js";
import { parseFestivalDateTime } from "../utils/clock.js";

const port = 4175;
const origin = "http://127.0.0.1:" + port;
const replica = await MongoMemoryReplSet.create({ replSet: { ip: "127.0.0.1", count: 1, storageEngine: "wiredTiger" } });
let server;
try {
  const uri = localDatabaseUri(replica.getUri("fifth_dimension_task3_phase3_preview"));
  await mongoose.connect(uri, localDatabaseOptions);
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  const credentials = new Map();
  async function create(name, role) {
    const email = name.toLowerCase().replaceAll(" ", "-") + "@preview.invalid";
    const password = randomBytes(18).toString("base64url");
    const attrs = role === "Participant" ? { university: "COMSATS", division: "A" } : {};
    const account = await User.create({ name, email, role, ...attrs, passwordHash: await hashPassword(password) });
    credentials.set(account, { email, password });
    return account;
  }
  const admin = await create("Preview Administrator", "Administrator");
  const owner = await create("Preview Organizer A", "Organizer");
  await create("Preview Organizer B", "Organizer");
  const captain = await create("Preview Captain", "Participant");
  const members = [await create("Preview Member A", "Participant"), await create("Preview Member B", "Participant")];
  const judges = await Promise.all(["A", "B", "C"].map(label => create("Preview Judge " + label, "Judge")));

  const code = "DEMO", day = "2027-05-10";
  const openingMinute = parseFestivalDateTime("2027-05-01T10:00");
  const closingMinute = parseFestivalDateTime("2027-05-01T11:00");
  await configureFestival({ title: "P38 Local Assessment", firstDate: day, clockMinute: openingMinute - 60 });
  const venue = await saveVenue(admin._id, null, { code: "HALL", name: "Design Hall", seats: 25 });
  await createEvent(owner._id, { code, title: "Design Demonstration", description: "Isolated Phase 3 assessment fixture",
    format: "Competition", capacity: 4, fee: 0, openingMinute, closingMinute });
  await publishEvent(owner._id, code);
  await saveSchedule(owner, code, { version: 0, allocation: { venueId: venue.id, day, start: "09:00", end: "10:00" },
    judgeIds: judges.map(judge => judge.id) });
  await advanceClock(openingMinute);
  const team = await changeTeam(captain._id, "create", null, { code, name: "Demonstration Team" });
  for (const member of members) {
    const invitation = await changeTeam(captain._id, "invite", team.id, { email: member.email });
    await changeTeam(member._id, "accept", invitation.id, {});
  }
  const entry = await submit(captain, code, team.id);
  await advanceClock(closingMinute);
  await changeAttendance(owner, code, "open", {});
  for (const person of [captain, ...members]) await changeAttendance(owner, code, "record", { member: person.id, decision: "Present" });
  await changeAttendance(owner, code, "finalize", {});

  const frontendDist = fileURLToPath(new URL("../../Frontend/dist/", import.meta.url));
  const config = { nodeEnv: "development", isProduction: false, accessTokenSecret: randomBytes(48).toString("hex"),
    appOrigins: [origin, "http://localhost:" + port] };
  server = createApp({ config, frontendDist }).listen(port, "127.0.0.1");
  await once(server, "listening");
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => {
    server.close();
    server.closeAllConnections();
  });
  const permitted = { Administrator: "/admin/appeals", Organizer: "/organizer/dashboard",
    Participant: "/participant/entries", Judge: "/judge/competitions" };
  for (const [account, login] of credentials) {
    const response = await fetch(origin + "/api/auth/signin", { method: "POST",
      headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest", Origin: origin },
      body: JSON.stringify(login) });
    assert.equal(response.status, 200, account.role + " sign-in");
    const Cookie = response.headers.getSetCookie().map(value => value.split(";")[0]).join("; ");
    const me = await fetch(origin + "/api/auth/me", { headers: { Cookie } });
    assert.equal(me.status, 200, account.role + " active session");
    const access = await fetch(origin + "/api" + permitted[account.role], { headers: { Cookie } });
    assert.equal(access.status, 200, account.role + " permitted operations");
    const restricted = account.role === "Administrator" ? "/judge/competitions" : "/admin/appeals";
    assert.equal((await fetch(origin + "/api" + restricted, { headers: { Cookie } })).status, 403);
    if (account.role === "Judge") {
      const { items } = await access.json();
      assert.equal(items[0].code, code);
      assert.equal(items[0].teams.length, 1);
    }
  }
  const directory = new URL("../private/", import.meta.url);
  await mkdir(directory, { recursive: true });
  const path = new URL("phase3-preview-" + randomBytes(5).toString("hex") + ".json", directory);
  const loginFile = Object.fromEntries([...credentials].map(([account, login]) => [account.name, { role: account.role, ...login }]));
  await writeFile(path, JSON.stringify(loginFile, null, 2) + "\n", { flag: "wx", mode: 0o600 });
  console.log("Local preview: http://localhost:" + port + "/");
  console.log("Judge dashboard: http://localhost:" + port + "/judge");
  console.log("Organizer publication: http://localhost:" + port + "/organizer/events/" + code + "/results");
  console.log("Captain result: http://localhost:" + port + "/participant/entries/" + entry.id + "/results");
  console.log("Isolated credentials: " + fileURLToPath(path));
  await once(server, "close");
} finally {
  server?.close();
  await mongoose.disconnect();
  await replica.stop();
}
