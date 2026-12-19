import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { createApp } from "../../app.js";
import Festival from "../../models/admin/Festival.js";
import Event from "../../models/organizer/Event.js";
import { parseFestivalDateTime } from "../../utils/clock.js";
import { createAccount } from "../helpers/accounts.js";
import { connectTestDatabase, disconnectTestDatabase } from "../helpers/testDatabase.js";
import { testConfig } from "../helpers/testConfig.js";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const click = (page, name) => page.getByRole("button", { name, exact: true }).click();
const show = (page, content) => page.getByText(content).first().waitFor();

test("B01 local Phase 1 program, venues, judge assignments, audit, notifications and independent sessions", { timeout: 150000 }, async t => {
  assert.equal(process.env.TEST_MONGODB_URI?.trim(), "");
  assert.equal(process.env.MONGOMS_RUNTIME_DOWNLOAD, "false");
  await connectTestDatabase();
  t.after(disconnectTestDatabase);
  const now = parseFestivalDateTime("2027-05-01T09:00");
  const day = "2027-05-10";
  await Festival.create({ title: "P38", firstDate: day, clockMinute: now, datesLocked: true });

  const password = randomBytes(20).toString("hex");
  const users = new Map();
  for (const [name, role] of [["Admin","Administrator"], ["Organizer","Organizer"], ["Other","Organizer"],
    ["Participant","Participant"], ["Holder","Participant"], ["Judge A","Judge"], ["Judge B","Judge"], ["Judge C","Judge"]]) {
    const email = name.replace(/ /g, "").toLowerCase() + "@example.com";
    users.set(name, await createAccount(role, { name, email, password }));
  }
  for (const [code, title, owner, format] of [["W","Robotics","Organizer","Workshop"],
    ["T","Circuit Design","Other","Competition"], ["U","Networking","Organizer","Workshop"],
    ["Q","Queued Event","Organizer","Workshop"], ["V","Later Session","Organizer","Workshop"]]) {
    await Event.create({ code, title, description: title, ownerId: users.get(owner)._id, format, capacity: 1,
      published: true, fee: 10, openingMinute: now, closingMinute: now + 60 });
  }

  const config = { ...testConfig, appOrigins: [] };
  config.appOrigins.push("http://127.0.0.1");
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
    const page = await browser.newPage({ viewport: { width, height: 850 }, reducedMotion: "reduce" });
    page.setDefaultTimeout(9000);
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => route.request().url().startsWith(origin + "/") ? route.continue() : route.abort());
    await page.goto(origin + path);
    if (name) {
      await page.locator("#signin-email").fill(users.get(name).email);
      await page.locator("#signin-password").fill(password);
      await click(page, "Sign In");
      await page.waitForURL(origin + path);
    }
    return page;
  }
  async function fits(page) {
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  }
  async function request(page, method, api, body) {
    return page.evaluate(async ({ method, api, body, key }) => {
      const response = await fetch(api, { method, headers: { "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest", "Idempotency-Key": key }, body: JSON.stringify(body) });
      return { status: response.status, body: await response.json() };
    }, { method, api, body, key: randomUUID() });
  }
  async function book(page, room, start, end, action = "Allocate event", date = day) {
    await page.getByLabel("Venue", { exact: true }).selectOption({ label: room });
    await page.getByLabel("Festival day").selectOption(date);
    await page.getByLabel("Start time").fill(start);
    await page.getByLabel("End time").fill(end);
    await click(page, action);
  }

  const admin = await open("/admin/venues", "Admin", 390);
  const form = admin.locator("form").filter({ has: admin.getByRole("heading", { name: "Add venue" }) });
  for (const [code, name, seats] of [["H","Hall","12"], ["L","Lab","8"]]) {
    await form.getByLabel("Venue code").fill(code);
    await form.getByLabel("Venue name").fill(name);
    await form.getByLabel("Seat count").fill(seats);
    await form.getByRole("button", { name: "Add venue" }).click();
    await admin.getByRole("heading", { name, exact: true }).waitFor();
  }
  await fits(admin);

  const publicA = await open("/program", undefined, 390);
  await show(publicA, "Unscheduled events");
  await fits(publicA);
  const originalDetails = await publicA.getByRole("link", { name: "W · Robotics" }).getAttribute("href");
  assert.equal(originalDetails, "/events/W");
  const participant = await open("/participant/entries", "Participant", 390);
  const holder = await open("/participant/entries", "Holder");
  const enroll = (page, code) => request(page, "POST", "/api/participant/events/" + code + "/entries", {});
  for (const code of ["W", "U", "V"]) assert.equal((await enroll(participant, code)).body.status, "Confirmed");
  assert.equal((await enroll(holder, "Q")).body.status, "Confirmed");
  assert.equal((await enroll(participant, "Q")).body.status, "Waiting");

  const schedule = await open("/organizer/events/W/schedule", "Organizer", 390);
  const stale = await open("/organizer/events/W/schedule", "Organizer");
  await stale.getByLabel("Venue", { exact: true }).waitFor();
  await book(schedule, "Hall (H) · 12 seats", "09:00", "10:00");
  await show(schedule, "Schedule saved.");
  await fits(schedule);
  await book(stale, "Hall (H) · 12 seats", "12:00", "13:00");
  await show(stale, "The allocation changed. Load its current version before trying again.");
  await click(stale, "Load current allocation");
  await stale.getByText(/09:00–10:00 PKT/).waitFor();

  const competition = await open("/organizer/events/T/schedule", "Other");
  for (const name of ["Judge A", "Judge B", "Judge C"]) await competition.getByLabel(name).check();
  await book(competition, "Hall (H) · 12 seats", "09:00", "10:00");
  await show(competition, "The session overlaps an existing commitment.");
  await show(competition, "venue");
  await book(competition, "Lab (L) · 8 seats", "09:00", "10:00");
  await show(competition, "Schedule saved.");
  assert.equal(await competition.getByRole("checkbox", { checked: true }).count(), 3);

  const later = await open("/organizer/events/V/schedule", "Organizer");
  await book(later, "Lab (L) · 8 seats", "11:00", "12:00", "Allocate event", "2027-05-11");
  await show(later, "Schedule saved.");
  await book(schedule, "Hall (H) · 12 seats", "10:00", "11:00", "Save allocation");
  await show(schedule, "Schedule saved.");

  const publicB = await open("/program");
  await publicA.reload();
  for (const visitor of [publicA, publicB]) {
    await visitor.getByLabel("Festival day").selectOption(day);
    await visitor.getByLabel("Venue", { exact: true }).selectOption("H");
    assert.equal(await visitor.getByRole("link", { name: "T · Circuit Design" }).count(), 0);
    assert.equal(await visitor.getByRole("link", { name: "V · Later Session" }).count(), 0);
    await visitor.getByRole("link", { name: "W · Robotics" }).click();
    await show(visitor, "0 attendees");
    await visitor.getByText(/10:00–11:00 PKT/).waitFor();
  }

  await participant.reload();
  await fits(participant);
  await show(participant, "Waiting entries (1)");
  await show(participant, "Unscheduled commitments (1)");
  await participant.getByRole("heading", { name: "Confirmed sessions" }).waitFor();
  const confirmed = participant.locator("#confirmed").getByRole("link");
  assert.deepEqual(await confirmed.allTextContents(), ["W", "V"]);
  await participant.goto(origin + "/participant/notices");
  await participant.getByRole("heading", { name: "W · Allocated" }).waitFor();
  await participant.getByRole("heading", { name: "W · Moved" }).waitFor();

  await admin.reload();
  await admin.getByLabel("Event code").fill("W");
  await admin.getByLabel("Action", { exact: true }).selectOption("Moved");
  const filtered = admin.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === "/api/admin/allocation-audit" && url.searchParams.get("event") === "W" &&
      url.searchParams.get("action") === "Moved";
  });
  await click(admin, "Filter history");
  assert.equal((await filtered).status(), 200);
  await admin.getByRole("heading", { name: "W · Moved" }).waitFor();
  await admin.getByRole("heading", { name: "T · Allocated" }).waitFor({ state: "hidden" });
  assert.equal(await admin.getByRole("heading", { name: "T · Allocated" }).count(), 0);
  assert.deepEqual(errors, []);
});
