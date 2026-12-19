import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { createApp } from "../../app.js";
import Festival from "../../models/admin/Festival.js";
import Venue from "../../models/admin/Venue.js";
import Event from "../../models/organizer/Event.js";
import { Team } from "../../models/participant/teams.js";
import { parseFestivalDateTime } from "../../utils/clock.js";
import { createAccount } from "../helpers/accounts.js";
import { connectTestDatabase, disconnectTestDatabase } from "../helpers/testDatabase.js";
import { testConfig } from "../helpers/testConfig.js";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const click = (page, name) => page.getByRole("button", { name, exact: true }).click();
const visible = (page, value) => page.getByText(value, { exact: true }).first().waitFor();

test("B02 local payments, rejection, replacement, refunds, attendance, exclusion, cancellation and refreshed statements", { timeout: 150000 }, async t => {
  assert.equal(process.env.TEST_MONGODB_URI?.trim(), "");
  assert.equal(process.env.MONGOMS_RUNTIME_DOWNLOAD, "false");
  await connectTestDatabase();
  t.after(disconnectTestDatabase);
  const now = parseFestivalDateTime("2027-05-01T09:00"), day = "2027-05-10";
  await Festival.create({ title: "P38", firstDate: day, clockMinute: now, datesLocked: true });
  const password = randomBytes(20).toString("hex");
  const users = new Map();
  for (const [name, role] of [["Admin", "Administrator"], ["Organizer", "Organizer"], ["P", "Participant"], ["Q", "Participant"],
    ["R", "Participant"], ["S", "Participant"], ["J1", "Judge"], ["J2", "Judge"], ["J3", "Judge"]]) {
    users.set(name, await createAccount(role, { name, email: name.toLowerCase() + "@example.com", password }));
  }
  const venue = await Venue.create({ code: "H", name: "Hall", seats: 60 });
  const event = async (code, fee, fields = {}) => Event.create({
    code, title: code, description: code, format: "Workshop", capacity: 2, fee,
    ownerId: users.get("Organizer")._id, published: true, openingMinute: now - 60, closingMinute: now + 60, ...fields,
  });
  await event("PAY", 1000);
  await event("UNPAID", 500, { allocation: { venue: venue._id, day, start: "09:00", end: "10:00" }, allocationVersion: 1 });
  const competition = await event("TEAM", 0, { format: "Competition",
    judgeIds: ["J1", "J2", "J3"].map(n => users.get(n)._id),
    allocation: { venue: venue._id, day, start: "10:00", end: "11:00" }, allocationVersion: 1 });
  const qualifier = await event("QUAL", 0, { format: "Competition",
    judgeIds: ["J1", "J2", "J3"].map(n => users.get(n)._id),
    allocation: { venue: venue._id, day, start: "11:00", end: "12:00" }, allocationVersion: 1 });
  const rosterFor = e => Team.create({ event: e._id, code: e.code, name: "Submitted roster",
    captain: users.get("P")._id, members: ["P", "Q", "R", "S"].map(name => users.get(name)._id) });
  const team = await rosterFor(competition), qualifyingTeam = await rosterFor(qualifier);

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
  async function page(path, name) {
    const instance = await browser.newPage({ viewport: { width: name === "P" ? 390 : 1440, height: 900 } });
    instance.setDefaultTimeout(12000);
    instance.on("pageerror", error => errors.push(error.message));
    await instance.route("**/*", route => route.request().url().startsWith(origin + "/") ? route.continue() : route.abort());
    await instance.goto(origin + path);
    if (name) {
      await instance.locator("#signin-email").fill(users.get(name).email);
      await instance.locator("#signin-password").fill(password);
      await click(instance, "Sign In");
      await instance.waitForURL(origin + path);
    }
    return instance;
  }
  async function call(instance, path, body) {
    return instance.evaluate(async ({ path, body, key }) => {
      const response = await fetch(path, { method: body === undefined ? "GET" : "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest", "Idempotency-Key": key },
        body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: response.status, data: await response.json() };
    }, { path, body, key: randomUUID() });
  }
  const p = await page("/participant/entries", "P");
  const member = await page("/participant/entries", "Q");
  const admin = await page("/admin/finance", "Admin");
  const organizer = await page("/organizer/events/TEAM/attendance", "Organizer");
  const enroll = (code, body = {}) => call(p, "/api/participant/events/" + code + "/entries", body);
  const paid = (await enroll("PAY")).data;
  const queued = (await enroll("UNPAID")).data;
  const confirmed = (await enroll("TEAM", { teamId: team.id })).data;
  assert.equal(queued.status, "Confirmed");
  assert.equal(confirmed.status, "Confirmed");
  const qualified = (await enroll("QUAL", { teamId: qualifyingTeam.id })).data;
  assert.equal(qualified.status, "Confirmed");
  assert.equal((await call(member, "/api/admin/payments")).status, 403);
  assert.equal((await call(member, "/api/participant/entries/" + paid._id + "/statement")).status, 404);
  const statement = origin + "/participant/entries/" + paid._id + "/statement";
  await p.goto(statement);
  await p.getByLabel("Payment reference").fill("First transfer");
  await click(p, "Submit payment");
  await p.getByText(/First transfer.*Pending/).waitFor();

  await admin.reload();
  await admin.getByLabel("Rejection reason").fill("Please use a fresh reference");
  await click(admin, "Reject");
  await p.reload();
  await p.getByText(/First transfer.*Rejected.*fresh reference/).waitFor();
  await p.getByLabel("Payment reference").fill("Replacement");
  await click(p, "Submit payment");
  await p.getByText(/Replacement.*Pending/).waitFor();
  await admin.reload();
  await click(admin, "Verify");
  await p.reload();
  await p.getByText(/Replacement.*Verified/).waitFor();
  const secondSession = await page("/participant/entries/" + paid._id + "/statement", "P");
  await secondSession.getByText(/Replacement.*Verified/).waitFor();

  await p.goto(origin + "/participant/entries");
  const paidCard = p.locator("article").filter({ has: p.getByText(paid._id, { exact: true }) });
  await paidCard.getByRole("button", { name: "Withdraw", exact: true }).click();
  await paidCard.getByRole("heading", { name: /Withdrawn/ }).waitFor();
  await admin.reload();
  await admin.getByLabel("Entry ID or payment reference").fill(paid._id);
  await click(admin, "Find statement");
  await admin.getByLabel("Refund installment amount").fill("300");
  await click(admin, "Record refund");
  await admin.getByText(/300.*PKT/).waitFor();
  await admin.getByLabel("Event to cancel").selectOption("PAY");
  await click(admin, "Cancel event");
  await visible(admin, "PAY was canceled.");
  await secondSession.reload();
  await secondSession.getByText(/Event canceled at/).waitFor();
  assert.equal((await call(secondSession, "/api/participant/entries/" + paid._id + "/statement")).data.refundDue, 700);

  assert.equal((await call(admin, "/api/admin/festival/advance-clock", { clock: "2027-05-01T10:00" })).status, 200);
  await organizer.goto(origin + "/organizer/events/UNPAID/attendance");
  await click(organizer, "Open attendance");
  assert.equal(await organizer.getByRole("option", { name: "Present", exact: true }).isDisabled(), true);
  await organizer.getByLabel("P", { exact: true }).selectOption("Absent");
  await click(organizer, "Finalize attendance");
  await visible(organizer, "Attendance finalized.");

  await organizer.goto(origin + "/organizer/events/TEAM/attendance");
  await click(organizer, "Open attendance");
  for (const [name, decision] of [["P (Captain)", "Absent"], ["Q", "Present"], ["R", "Present"], ["S", "Present"]]) {
    const response = organizer.waitForResponse(r => r.url().endsWith("/attendance/record"));
    await organizer.getByLabel(name, { exact: true }).selectOption(decision);
    assert.equal((await response).status(), 200);
  }
  await click(organizer, "Finalize attendance");
  await visible(organizer, "Attendance finalized.");
  await member.goto(origin + "/participant/entries/" + confirmed._id + "/statement");
  await visible(member, "The recorded captain was absent.");
  await organizer.goto(origin + "/organizer/events/QUAL/attendance");
  await click(organizer, "Open attendance");
  for (const [name, decision] of [["P (Captain)", "Present"], ["Q", "Present"], ["R", "Present"], ["S", "Absent"]]) {
    const response = organizer.waitForResponse(r => r.url().endsWith("/attendance/record"));
    await organizer.getByLabel(name, { exact: true }).selectOption(decision);
    assert.equal((await response).status(), 200);
  }
  await click(organizer, "Finalize attendance");
  await visible(organizer, "Qualified");
  await member.goto(origin + "/participant/entries/" + qualified._id + "/statement");
  await visible(member, "Qualified");
  const visitor = await page("/program");
  await visitor.getByRole("heading", { name: "Canceled events" }).waitFor();
  await visitor.locator('a[href="/events/PAY"]').click();
  await visible(visitor, "Canceled");
  assert.deepEqual(errors, []);
});
