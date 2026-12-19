import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { once } from "node:events";
import { test } from "node:test";
import mongoose from "mongoose";
import { createApp } from "../../app.js";
import { createAccount } from "../helpers/accounts.js";
import { testConfig } from "../helpers/testConfig.js";
import { connectTestDatabase, disconnectTestDatabase } from "../helpers/testDatabase.js";
import Festival from "../../models/admin/Festival.js";
import Event from "../../models/organizer/Event.js";
import { parseFestivalDateTime } from "../../utils/clock.js";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const password = randomBytes(20).toString("hex");
const email = i => "browser" + i + "@example.com";
const button = (p, name) => p.getByRole("button", { name, exact: true });
const link = (p, name) => p.getByRole("link", { name, exact: true });
const see = (p, text) => p.getByText(text, { exact: false }).first().waitFor();
const card = (p, text) => p.locator("article").filter({ hasText: text }).first();
const click = (p, name) => button(p, name).click();
const teams = "/participant/teams", entries = "/participant/entries", notices = "/participant/notices";

test("P38 local Chromium journeys", { timeout: 150000 }, async t => {
  assert.equal(process.env.TEST_MONGODB_URI?.trim(), "");
  assert.equal(process.env.MONGOMS_RUNTIME_DOWNLOAD, "false");
  await connectTestDatabase();
  t.after(disconnectTestDatabase);
  assert.equal(mongoose.connection.host, "127.0.0.1");
  assert.match(mongoose.connection.name, /^fifth_dimension_test_/);
  const accounts = [];
  for (const [i, role] of ["Participant", "Participant", "Participant", "Organizer", "Organizer", "Administrator"].entries()) {
    accounts.push(await createAccount(role, { email: email(i), name: "Tester " + i, password }));
  }
  const now = parseFestivalDateTime("2027-05-01T09:00");
  await Festival.create({ title: "P38", firstDate: "2027-05-10", datesLocked: true, clockMinute: now });
  for (const [code, format, owner, title] of [["W", "Workshop", 3, "Robotics"], ["T", "Competition", 4, "Circuit design"]]) {
    await Event.create({ code, title, format, description: title, ownerId: accounts[owner]._id, published: true,
      capacity: 1, fee: 0, openingMinute: now, closingMinute: now + 30 });
  }
  const config = { ...testConfig, appOrigins: ['http://127.0.0.1'] };
  const server = createApp({ config, frontendDist: fileURLToPath(new URL("../../../Frontend/dist/", import.meta.url)) })
    .listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.close(); server.closeAllConnections(); });
  const origin = "http://127.0.0.1:" + server.address().port;
  config.appOrigins.push(origin);
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  t.after(() => browser.close());
  const errors = [];
  async function login(i, path, width = 1440) {
    const p = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    p.setDefaultTimeout(6000);
    p.on("pageerror", e => errors.push(e.message));
    await p.route("**/*", route => route.request().url().startsWith(origin + "/") ? route.continue() : route.abort());
    await p.goto(origin + path);
    await p.locator("#signin-email").fill(email(i));
    await p.locator("#signin-password").fill(password);
    await click(p, "Sign In");
    await p.waitForURL(origin + path);
    return p;
  }
  async function fits(p, width) {
    await p.setViewportSize({ width, height: 900 });
    await p.evaluate(() => document.fonts.ready);
    const excess = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.equal(excess, 0, "overflow at " + width);
  }
  const a = await login(0, teams, 390);
  await see(a, "Form a team");
  await fits(a, 390);
  await button(a, "Menu").focus();
  await a.keyboard.press("Enter");
  await link(a, "Registrations").waitFor();
  for (let i = 0; i < 8 && !await link(a, "Registrations").evaluate(el => el === document.activeElement); i++) {
    await a.keyboard.press("Tab");
  }
  await a.keyboard.press("Enter");
  await see(a, "Published events");
  assert.equal(await button(a, "Menu").getAttribute("aria-expanded"), "false");
  await click(a, "Menu");
  await link(a, "Teams").click();
  await a.locator("#team-name").fill("Orbit");
  await click(a, "Create team");
  await see(a, "Tester 0 (Captain)");
  for (const i of [1, 2]) {
    await a.getByLabel("Participant email").fill(email(i));
    await click(a, "Invite");
    await see(a, "Outstanding invitations (" + i + ")");
  }
  const b = await login(1, teams, 834);
  const c = await login(2, teams);
  for (const p of [b, c]) {
    await click(p, "Accept");
    await button(p, "Leave team").waitFor();
  }
  await a.reload();
  await link(a, "Register team").click();
  await button(a, "Register team · Orbit").click();
  await see(a, "T · Confirmed");
  await see(a, "Tester 0 (Captain), Tester 1, Tester 2");
  await fits(a, 320);
  await fits(a, 1200);
  await fits(a, 390);
  await a.goto(origin + teams);
  await see(a, "Roster locked");
  assert.equal(await button(a, "Invite").count(), 0);
  await a.goto(origin + entries);
  await click(a, "Request place");
  await see(a, "2 of 4 confirmations remaining");
  await b.goto(origin + entries);
  await click(b, "Join waiting list");
  await see(b, "on the waiting list");
  await fits(b, 834);
  const o1 = await login(3, "/organizer/events");
  await link(o1, "Inspect entries for W").click();
  await see(o1, "Waiting claims (1)");
  await fits(o1, 1440);
  const holder = card(o1, "Tester 0");
  await holder.getByLabel("Withdrawal reason").fill("Room change");
  await click(holder, "Withdraw");
  await see(o1, "Waiting claims (0)");
  await b.reload();
  await see(b, "2 of 4 confirmations remaining");
  await b.goto(origin + notices);
  await see(b, "Promoted");
  await a.goto(origin + notices);
  await see(a, "Withdrawal reason: Room change");
  const unread = async p => Number((await p.locator("h2 [aria-live]").innerText()).match(/\d+/)[0]);
  const before = await unread(a);
  await click(card(a, "Room change"), "Mark as read");
  await card(a, "Room change").getByText("Read", { exact: true }).waitFor();
  await a.reload();
  await card(a, "Room change").getByText("Read", { exact: true }).waitFor();
  const again = await login(0, notices, 390);
  await card(again, "Room change").getByText("Read", { exact: true }).waitFor();
  assert.equal(await unread(again), before - 1);
  await fits(again, 390);
  const o2 = await login(4, "/organizer/events/T/entries", 390);
  await see(o2, "Tester 0 (Captain), Tester 1, Tester 2");
  await fits(o2, 390);
  await o2.goto(origin + "/organizer/events/W/entries");
  await see(o2, "Event not found among your events");
  await c.goto(origin + "/organizer/events/T/entries");
  await see(c, "Access denied");
  await c.goto(origin + entries);
  await click(c, "Join waiting list");
  await see(c, "on the waiting list");
  const admin = await login(5, "/admin");
  await admin.locator("#advance-clock").fill("2027-05-01T09:35");
  const response = admin.waitForResponse(r => r.url().endsWith("/advance-clock"));
  await click(admin, "Advance Clock");
  assert.equal((await response).status(), 200);
  await c.reload();
  await see(c, "Your status: Expired");
  assert.equal(await button(c, "Withdraw").count(), 0);
  await b.goto(origin + entries);
  await see(b, "2 of 4 confirmations remaining");
  assert.equal(await button(b, "Withdraw").count(), 0);
  assert.deepEqual(errors, []);
});
