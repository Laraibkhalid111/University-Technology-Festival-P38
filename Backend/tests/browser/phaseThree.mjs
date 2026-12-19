import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { createApp } from "../../app.js";
import Festival from "../../models/admin/Festival.js";
import { parseFestivalDateTime } from "../../utils/clock.js";
import { createAccount } from "../helpers/accounts.js";
import { connectTestDatabase, disconnectTestDatabase } from "../helpers/testDatabase.js";
import { testConfig } from "../helpers/testConfig.js";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const button = (page, name) => page.getByRole("button", { name, exact: true });
const see = (page, name) => page.getByText(name, { exact: true }).first().waitFor();

test("B03 isolated browser journey from venue and enrollment through evaluation, appeal and immutable rankings", { timeout: 180000 }, async t => {
  assert.equal(process.env.TEST_MONGODB_URI?.trim(), "");
  assert.equal(process.env.MONGOMS_RUNTIME_DOWNLOAD, "false");
  await connectTestDatabase();
  t.after(disconnectTestDatabase);
  const now = parseFestivalDateTime("2027-05-01T09:00");
  const day = "2027-05-10";
  await Festival.create({ title: "P38", firstDate: day, clockMinute: now, datesLocked: true });

  const password = randomBytes(20).toString("hex");
  const users = new Map();
  const roleGroups = {
    Administrator: ["Admin"], Organizer: ["Owner"], Judge: ["J1", "J2", "J3", "Unassigned"],
    Participant: ["P", "Q", "R", "S", "T", "U"],
  };
  for (const [role, names] of Object.entries(roleGroups)) {
    for (const name of names) users.set(name, await createAccount(role, { name, email: name.toLowerCase() + "@example.com", password }));
  }
  const config = { ...testConfig, appOrigins: ["http://127.0.0.1"] };
  const server = createApp({ config, frontendDist: fileURLToPath(new URL("../../../Frontend/dist/", import.meta.url)) })
    .listen(0, "127.0.0.1");
  t.after(() => { server.close(); server.closeAllConnections(); });
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  config.appOrigins.push(origin);
  const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--disable-background-networking"] });
  t.after(() => browser.close());
  const errors = [];
  async function open(path, name, width = 1440) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.setDefaultTimeout(12000);
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => route.request().url().startsWith(origin + "/") ? route.continue() : route.abort());
    await page.goto(origin + path);
    if (name) {
      await page.locator("#signin-email").fill(users.get(name).email);
      await page.locator("#signin-password").fill(password);
      await button(page, "Sign In").click();
      await page.waitForURL(origin + path);
    }
    return page;
  }
  async function call(page, method, path, body, expected = 200) {
    const result = await page.evaluate(async ({ method, path, body, key }) => {
      const response = await fetch("/api" + path, { method, body: JSON.stringify(body),
        headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest", "Idempotency-Key": key } });
      return { status: response.status, data: await response.json() };
    }, { method, path, body, key: randomUUID() });
    assert.equal(result.status, expected, path + ": " + JSON.stringify(result.data));
    return result.data;
  }
  const admin = await open("/admin/venues", "Admin");
  const owner = await open("/organizer/events", "Owner");
  const room = await call(admin, "POST", "/admin/venues", { code: "H", name: "Design Hall", seats: 25 }, 201);
  await call(owner, "POST", "/organizer/events", { code: "DES", title: "Design Open", description: "Build and review designs",
    format: "Competition", capacity: 3, fee: 100, openingTime: "2027-05-01T09:30", closingTime: "2027-05-01T10:30" }, 201);
  await call(owner, "POST", "/organizer/events/DES/publish", {});
  await call(owner, "PUT", "/organizer/events/DES/schedule", { version: 0, allocation: { venueId: room.id, day, start: "09:00", end: "10:00" },
    judgeIds: ["J1","J2","J3"].map(name => users.get(name).id) });
  await call(admin, "POST", "/admin/festival/advance-clock", { clock: "2027-05-01T10:01" });

  const participants = new Map();
  for (const name of ["P", "Q", "R", "S", "T", "U"]) participants.set(name, await open("/participant/entries", name, name === "P" ? 420 : 1440));
  async function register(captain, members, name) {
    const page = participants.get(captain);
    const team = await call(page, "POST", "/participant/teams", { code: "DES", name }, 201);
    for (const member of members) {
      const invite = await call(page, "POST", "/participant/teams/" + team._id + "/invite", { email: users.get(member).email });
      await call(participants.get(member), "POST", "/participant/teams/invitations/" + invite._id + "/accept", {});
    }
    const entry = await call(page, "POST", "/participant/events/DES/entries", { teamId: team._id }, 201);
    assert.equal(entry.invoice.charge, 100);
    return entry;
  }
  const eligible = await register("P", ["Q", "R"], "Team North");
  const excluded = await register("S", ["T", "U"], "Team South");
  const p = participants.get("P");
  await p.goto(origin + "/participant/entries/" + eligible._id + "/statement");
  await p.getByLabel("Payment reference").fill("design-payment");
  await button(p, "Submit payment").click();
  await p.getByText(/design-payment.*Pending/).waitFor();
  await admin.goto(origin + "/admin/finance");
  await button(admin, "Verify").click();
  await see(admin, "No pending payments.");
  await call(admin, "POST", "/admin/festival/advance-clock", { clock: "2027-05-01T10:30" });
  await owner.goto(origin + "/organizer/events/DES/attendance");
  await button(owner, "Open attendance").click();
  for (const [label, decision] of [["P (Captain)", "Present"], ["Q", "Present"], ["R", "Present"],
    ["S (Captain)", "Absent"], ["T", "Absent"], ["U", "Absent"]]) {
    const recorded = owner.waitForResponse(response => response.url().endsWith("/attendance/record"));
    await owner.getByLabel(label, { exact: true }).selectOption(decision);
    assert.equal((await recorded).status(), 200);
  }
  await button(owner, "Finalize attendance").click();
  await see(owner, "Attendance finalized.");
  const excludedPage = participants.get("S");
  await excludedPage.goto(origin + "/participant/entries/" + excluded._id + "/results");
  await excludedPage.getByText(/The recorded captain was absent/).waitFor();

  const unassigned = await open("/judge", "Unassigned");
  await see(unassigned, "No assigned competitions.");
  await call(unassigned, "POST", "/judge/competitions/DES/entries/" + eligible._id + "/evaluations",
    { design: 99, execution: 99, impact: 99 }, 404);
  await call(p, "GET", "/judge/competitions", undefined, 403);
  const judges = new Map();
  for (const name of ["J1","J2","J3"]) judges.set(name, await open("/judge", name));
  const judge = judges.get("J1");
  await judge.getByLabel("Design", { exact: true }).fill("80");
  await button(judge, "Save private draft").click();
  await judge.getByText(/Private draft saved/).waitFor();
  assert.equal(await judges.get("J2").getByLabel("Design", { exact: true }).inputValue(), "");
  async function submit(page, score, revision = false) {
    for (const criterion of ["Design", "Execution", "Impact"]) await page.getByLabel(criterion, { exact: true }).fill(String(score));
    await button(page, revision ? "Submit revision" : "Submit evaluation").click();
    await page.getByText("Submitted version " + (revision ? 2 : 1), { exact: true }).waitFor();
  }
  for (const page of judges.values()) await submit(page, 70);
  await submit(judge, 100, true);
  await owner.goto(origin + "/organizer/events/DES/schedule");
  await see(owner, "Judge assignments are locked after the first submitted evaluation.");
  await owner.goto(origin + "/organizer/events/DES/results");
  await button(owner, "Publish results").click();
  await owner.getByRole("link", { name: "View published results" }).waitFor();
  const publicOne = await open("/results");
  await publicOne.getByRole("link", { name: "Design Open" }).click();
  await see(publicOne, "80.00");

  await p.goto(origin + "/participant/entries/" + eligible._id + "/results");
  await see(p, "80.00");
  await p.getByLabel("Criterion").selectOption("design");
  await p.getByLabel("Written grounds").fill("Review the recorded criterion average.");
  await button(p, "Submit appeal").click();
  await see(p, "Awaiting review");
  await admin.goto(origin + "/admin/appeals");
  await see(admin, "Review version 1");
  await admin.getByLabel("Decision").selectOption("Accepted");
  await admin.getByLabel("Certified score").fill("100");
  await admin.getByLabel("Ruling reasons").fill("Certification supports the corrected average.");
  await button(admin, "Record ruling").click();
  await admin.getByText(/Accepted.*Reviewed version 1/).waitFor();

  const publicTwo = await open("/results/DES");
  await publicOne.reload();
  for (const visitor of [publicOne, publicTwo]) {
    await see(visitor, "89.00");
    await visitor.getByLabel("Publication version").selectOption("1");
    await see(visitor, "80.00");
  }
  await p.goto(origin + "/participant/notices");
  await p.getByText(/Appeal accepted/).waitFor();
  await admin.goto(origin + "/admin/finance");
  await admin.getByText(/DES.*Appeal accepted.*Admin/).waitFor();
  assert.deepEqual(errors, []);
});
