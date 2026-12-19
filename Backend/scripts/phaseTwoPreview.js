import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { createApp } from "../app.js";
import User from "../models/admin/User.js";
import { seedFixture } from "../seed/fixture.js";
import { localDatabaseOptions, localDatabaseUri } from "../utils/localDatabase.js";
import { hashPassword } from "../utils/passwords.js";
import { saveSchedule, saveVenue } from "../services/scheduling.js";
import { submit } from "../services/entries.js";

const port = 4174;
const origin = "http://127.0.0.1:" + port;
const replica = await MongoMemoryReplSet.create({ replSet: { ip: "127.0.0.1", count: 1, storageEngine: "wiredTiger" } });
let server;
try {
  const uri = localDatabaseUri(replica.getUri("fifth_dimension_task3_phase2_preview"));
  await mongoose.connect(uri, localDatabaseOptions);
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));

  const logins = {};
  async function createUser(name, role, extra = {}) {
    const email = name.toLowerCase().replaceAll(" ", "-") + "@preview.invalid";
    const password = randomBytes(18).toString("base64url");
    logins[name] = { email, password };
    return User.create({ name, email, role, passwordHash: await hashPassword(password), ...extra });
  }
  const admin = await createUser("Preview Administrator", "Administrator");
  const A = await createUser("Preview Organizer A", "Organizer");
  const B = await createUser("Preview Organizer B", "Organizer");
  const participant = await createUser("Preview Participant", "Participant", { university: "COMSATS", division: "A" });
  await seedFixture({ firstDate: "2027-05-20", owners: { A, B } });
  const hall = await saveVenue(admin._id, null, { code: "LAB", name: "Circuit Lab", seats: 24 });
  await saveSchedule(A, "A10", { version: 0, allocation: {
    venueId: hall.id, day: "2027-05-20", start: "09:30", end: "10:30",
  } });
  await submit(participant, "A10");
  // D1 opens one simulated minute after the standard fixture clock.
  const { advanceClock } = await import("../services/festivalWrites.js");
  const { parseFestivalDateTime } = await import("../utils/clock.js");
  await advanceClock(parseFestivalDateTime("2027-05-10T12:01"));
  const paidEntry = await submit(participant, "D1");

  const appOrigins = [origin, "http://localhost:" + port];
  const frontendDist = fileURLToPath(new URL("../../Frontend/dist/", import.meta.url));
  const config = { nodeEnv: "development", isProduction: false, accessTokenSecret: randomBytes(48).toString("hex"), appOrigins };
  server = createApp({ config, frontendDist }).listen(port, "127.0.0.1");
  await once(server, "listening");
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => {
    server.close();
    server.closeAllConnections();
  });

  const login = await fetch(origin + "/api/auth/signin", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest", Origin: origin },
    body: JSON.stringify(logins["Preview Administrator"]),
  });
  assert.equal(login.status, 200, "Local preview administrator sign-in");
  const cookie = login.headers.getSetCookie().map(value => value.split(";")[0]).join("; ");
  assert.equal((await fetch(origin + "/api/admin/payments", { headers: { Cookie: cookie } })).status, 200);
  assert.equal((await fetch(origin + "/program")).status, 200);

  const folder = new URL("../private/", import.meta.url);
  await mkdir(folder, { recursive: true });
  const credentials = new URL("phase2-preview-" + randomBytes(5).toString("hex") + ".json", folder);
  await writeFile(credentials, JSON.stringify(logins, null, 2) + "\n", { flag: "wx", mode: 0o600 });
  console.log("Preview: http://localhost:" + port + "/program");
  console.log("Administrator: http://localhost:" + port + "/admin/finance");
  console.log("Participant demo statement: http://localhost:" + port + "/participant/entries/" + paidEntry.id + "/statement");
  console.log("Verified local administrator sign-in. Local-only credentials: " + fileURLToPath(credentials));
  await once(server, "close");
} finally {
  server?.close();
  await mongoose.disconnect();
  await replica.stop();
}
