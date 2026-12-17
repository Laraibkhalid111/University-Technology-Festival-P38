import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../../app.js";
import Event from "../../models/organizer/Event.js";
import Festival from "../../models/admin/Festival.js";
import { testConfig } from "../helpers/testConfig.js";
import { clearTestDatabase, connectTestDatabase, disconnectTestDatabase, reconnectTestDatabase } from "../helpers/testDatabase.js";
import { browser, signedInAs } from "../helpers/accounts.js";

const app = createApp({ config: testConfig });

beforeAll(connectTestDatabase);
afterAll(disconnectTestDatabase);
beforeEach(clearTestDatabase);

// Illustrative sample values for isolated tests only.
const FESTIVAL = { title: "University Technology Festival", firstDate: "2027-05-20", initialClock: "2027-05-01T09:00" };
const BASE = {
  code: "A10",
  title: "Robotics Lab",
  description: "Hands-on robotics workshop.",
  format: "Workshop",
  capacity: 20,
  fee: 500,
  openingTime: "2027-05-05T10:00",
  closingTime: "2027-05-10T12:00",
};

let admin, orgA, orgB;

async function setup() {
  ({ client: admin } = await signedInAs(app, "Administrator"));
  expect((await admin.put("/api/admin/festival").send(FESTIVAL)).status).toBe(201);
  ({ client: orgA } = await signedInAs(app, "Organizer", { name: "Omar", email: "omar@example.com" }));
  ({ client: orgB } = await signedInAs(app, "Organizer", { name: "Bushra", email: "bushra@example.com" }));
}

const create = (client, overrides = {}) => client.post("/api/organizer/events").send({ ...BASE, ...overrides });
const publish = (client, code) => client.post(`/api/organizer/events/${code}/publish`);
const unpublish = (client, code) => client.post(`/api/organizer/events/${code}/unpublish`);
const advance = (clock) => admin.post("/api/admin/festival/advance-clock").send({ clock });
const stored = (code) => Event.findOne({ code }).lean();
const festival = () => Festival.findById("festival").lean();

// Creates and publishes a workshop on one day with [open, close) times.
async function workshop(client, code, day, open, close, format = "Workshop") {
  const created = await create(client, { code, format, openingTime: `${day}T${open}`, closingTime: `${day}T${close}` });
  expect(created.status).toBe(201);
  return await publish(client, code);
}

describe("Create Event: validation", () => {
  beforeEach(setup);

  it("creates a draft owned by the signed-in organizer", async () => {
    const response = await create(orgA);
    expect(response.status).toBe(201);
    expect(response.body.message).toBe("Event A10 created as a draft.");
    expect(response.body.event).toMatchObject({
      code: "A10", state: "Draft", published: false, capacity: 20, entryUnit: "attendees", fee: 500,
      openingTime: "2027-05-05T10:00", closingTime: "2027-05-10T12:00",
    });
    const record = await stored("A10");
    expect(record.published).toBe(false);
    expect(String(record.ownerId)).toBeTruthy();
    expect((await create(orgA, { code: "C1", format: "Competition" })).body.event.entryUnit).toBe("teams");
  });

  it("is rejected before the festival is configured", async () => {
    await Festival.deleteMany({});
    const response = await create(orgA);
    expect(response.status).toBe(409);
    expect(await Event.countDocuments()).toBe(0);
  });

  it.each([{ ownerId: "x" }, { published: true }, { state: "Open" }, { organizer: "Bushra" }])(
    "refuses fields the organizer cannot set: %j",
    async (extra) => {
      expect((await create(orgA, extra)).status).toBe(400);
      expect(await Event.countDocuments()).toBe(0);
    }
  );

  it.each(["a10", " A10", "A10 ", "A 10", "A-10", "A_10", "É1", "", 10, null])("rejects code %j", async (code) => {
    const response = await create(orgA, { code });
    expect(response.status).toBe(400);
    expect(response.body.fieldErrors.code).toBeDefined();
    expect(await Event.countDocuments()).toBe(0);
  });

  it("accepts uppercase letters and digits, and keeps codes unique across organizers", async () => {
    for (const code of ["A", "9", "ZZ99", "A10", "A2"]) expect((await create(orgA, { code })).status).toBe(201);
    const duplicate = await create(orgB, { code: "A10" });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.fieldErrors.code).toBe("This code is already in use.");
    expect(await Event.countDocuments()).toBe(5);
  });

  it("keeps the code immutable", async () => {
    await create(orgA);
    const response = await orgA.patch("/api/organizer/events/A10").send({ code: "B10" });
    expect(response.status).toBe(400);
    expect(await stored("A10")).not.toBeNull();
    expect(await stored("B10")).toBeNull();
  });

  it.each([
    [{ title: "" }, "title"], [{ title: "   " }, "title"], [{ description: " " }, "description"],
    [{ format: "Seminar" }, "format"], [{ format: "workshop" }, "format"], [{ format: "" }, "format"],
    [{ capacity: 0 }, "capacity"], [{ capacity: 23 }, "capacity"], [{ capacity: 1.5 }, "capacity"],
    [{ capacity: "" }, "capacity"], [{ capacity: "ten" }, "capacity"], [{ capacity: null }, "capacity"], [{ capacity: "1e1" }, "capacity"],
    [{ fee: -1 }, "fee"], [{ fee: 7001 }, "fee"], [{ fee: 0.5 }, "fee"], [{ fee: "100.00" }, "fee"], [{ fee: "" }, "fee"],
    [{ openingTime: "2027-05-05T10:00:00" }, "openingTime"], [{ closingTime: "2027-02-29T10:00" }, "closingTime"],
  ])("rejects %j", async (override, field) => {
    const response = await create(orgA, override);
    expect(response.status).toBe(400);
    expect(Object.keys(response.body.fieldErrors)).toContain(field);
    expect(await Event.countDocuments()).toBe(0);
  });

  it.each([[{ capacity: 1 }], [{ capacity: 22 }], [{ fee: 0 }], [{ fee: 7000 }], [{ capacity: "22", fee: "7000" }]])(
    "accepts boundary %j",
    async (override) => {
      expect((await create(orgA, override)).status).toBe(201);
    }
  );

  it("requires Opening Time strictly before Closing Time", async () => {
    let response = await create(orgA, { openingTime: "2027-05-10T12:00", closingTime: "2027-05-10T12:00" });
    expect(response.status).toBe(400);
    expect(response.body.fieldErrors.closingTime).toBeDefined();
    response = await create(orgA, { openingTime: "2027-05-10T12:01", closingTime: "2027-05-10T12:00" });
    expect(response.status).toBe(400);
    expect((await create(orgA, { openingTime: "2027-05-10T11:59", closingTime: "2027-05-10T12:00" })).status).toBe(201);
  });

  it("requires Closing Time strictly before 00:00 on the first festival date", async () => {
    expect((await create(orgA, { code: "OK1", closingTime: "2027-05-19T23:59" })).status).toBe(201);
    const atMidnight = await create(orgA, { code: "NO1", closingTime: "2027-05-20T00:00" });
    expect(atMidnight.status).toBe(400);
    expect(atMidnight.body.fieldErrors.closingTime).toBe(
      "Closing Time must be before 00:00 on 2027-05-20, the first festival date."
    );
    expect((await create(orgA, { code: "NO2", closingTime: "2027-05-21T10:00" })).status).toBe(400);
    expect(await Event.countDocuments()).toBe(1);
  });
});

describe("ownership and access", () => {
  beforeEach(async () => {
    await setup();
    await create(orgA);
  });

  it("hides another organizer's events, drafts included, and refuses changes", async () => {
    expect((await orgB.get("/api/organizer/events/A10")).status).toBe(404);
    expect((await orgB.patch("/api/organizer/events/A10").send({ title: "Mine now" })).status).toBe(404);
    expect((await publish(orgB, "A10")).status).toBe(404);
    expect((await orgB.get("/api/organizer/events")).body).toMatchObject({ items: [], total: 0 });
    const record = await stored("A10");
    expect(record).toMatchObject({ title: "Robotics Lab", published: false });
  });

  it("lists only owned events, searching title or code (trimmed, case-insensitive, literal)", async () => {
    await create(orgA, { code: "B7", title: "Web Design Sprint" });
    await create(orgB, { code: "C1", title: "Robotics League" });
    let response = await orgA.get("/api/organizer/events").query({ q: "  rObOt " });
    expect(response.body.items.map((e) => e.code)).toEqual(["A10"]);
    response = await orgA.get("/api/organizer/events").query({ q: "b7" });
    expect(response.body.items.map((e) => e.code)).toEqual(["B7"]);
    response = await orgA.get("/api/organizer/events").query({ q: "." });
    expect(response.body.total).toBe(0);
    response = await orgA.get("/api/organizer/events");
    expect(response.body.items.map((e) => e.code)).toEqual(["A10", "B7"]);
  });

  it("lets the administrator inspect every event, drafts included, read-only", async () => {
    await create(orgB, { code: "C1", format: "Competition" });
    let response = await admin.get("/api/admin/events");
    expect(response.status).toBe(200);
    expect(response.body.items.map((e) => [e.code, e.organizer, e.state])).toEqual([["A10", "Omar", "Draft"], ["C1", "Bushra", "Draft"]]);
    expect(JSON.stringify(response.body)).not.toMatch(/@example\.com|passwordHash/);
    response = await admin.get("/api/admin/events/A10");
    expect(response.body.event).toMatchObject({ code: "A10", organizer: "Omar", state: "Draft" });
    expect((await admin.get("/api/admin/events").query({ state: "Draft", q: "c1" })).body.total).toBe(1);
    expect((await admin.get("/api/admin/events").query({ state: "Pending" })).status).toBe(400);
    // No administrator route changes an event; organizer routes refuse the administrator.
    expect((await admin.patch("/api/organizer/events/A10").send({ title: "X" })).status).toBe(403);
    expect((await admin.post("/api/organizer/events/A10/publish")).status).toBe(403);
    expect((await admin.patch("/api/admin/events/A10").send({ title: "X" })).status).toBe(404);
    expect((await stored("A10")).title).toBe("Robotics Lab");
  });

  it("refuses participants, judges and visitors on private event records", async () => {
    const { client: participant } = await signedInAs(app, "Participant");
    const { client: judge } = await signedInAs(app, "Judge");
    for (const client of [participant, judge]) {
      expect((await client.get("/api/organizer/events/A10")).status).toBe(403);
      expect((await client.get("/api/admin/events/A10")).status).toBe(403);
    }
    expect((await browser(app).get("/api/organizer/events/A10")).status).toBe(401);
    expect((await browser(app).get("/api/admin/events")).status).toBe(401);
  });
});

describe("lifecycle on the stored clock", () => {
  beforeEach(async () => {
    await setup();
    await create(orgA);
  });

  it("publishes and unpublishes one minute before opening, but not at opening", async () => {
    await advance("2027-05-05T09:59");
    let response = await publish(orgA, "A10");
    expect(response.status).toBe(200);
    expect(response.body.event.state).toBe("Upcoming");
    response = await unpublish(orgA, "A10");
    expect(response.status).toBe(200);
    expect(response.body.event.state).toBe("Draft");
    expect((await publish(orgA, "A10")).status).toBe(200);

    await advance("2027-05-05T10:00");
    response = await unpublish(orgA, "A10");
    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/only before its Opening Time/);
    expect((await stored("A10")).published).toBe(true);
  });

  it("rejects publishing a draft at or after its opening, until it is rescheduled", async () => {
    await advance("2027-05-05T10:00");
    let response = await publish(orgA, "A10");
    expect(response.status).toBe(409);
    expect((await stored("A10")).published).toBe(false);
    expect((await festival()).datesLocked).toBe(false); // a rejected first publication does not lock
    response = await orgA.patch("/api/organizer/events/A10").send({ openingTime: "2027-05-12T10:00", closingTime: "2027-05-15T10:00" });
    expect(response.status).toBe(200);
    expect((await publish(orgA, "A10")).status).toBe(200);
  });

  it("rejects publishing twice and unpublishing a draft", async () => {
    expect((await unpublish(orgA, "A10")).status).toBe(409);
    await publish(orgA, "A10");
    expect((await publish(orgA, "A10")).status).toBe(409);
  });

  it("after opening allows only Title and Description, in Open and Closed", async () => {
    await publish(orgA, "A10");
    for (const clock of ["2027-05-06T00:00", "2027-05-10T12:00"]) {
      await advance(clock);
      const state = clock.startsWith("2027-05-06") ? "Open" : "Closed";
      for (const change of [{ capacity: 10 }, { fee: 0 }, { format: "Competition" }, { openingTime: "2027-05-05T11:00" }, { closingTime: "2027-05-11T12:00" }, { title: "New", capacity: 10 }]) {
        const response = await orgA.patch("/api/organizer/events/A10").send(change);
        expect(response.status).toBe(409);
        expect(response.body.message).toBe(`Event A10 is ${state}. After a published event opens, only Title and Description can change.`);
      }
      expect(await stored("A10")).toMatchObject({ capacity: 20, fee: 500, format: "Workshop" });
      const response = await orgA.patch("/api/organizer/events/A10").send({ title: `Lab (${state})`, description: "Updated." });
      expect(response.status).toBe(200);
      expect(response.body.event).toMatchObject({ title: `Lab (${state})`, state });
    }
  });

  it("revalidates a published event edited before opening and keeps it on rejection", async () => {
    await publish(orgA, "A10");
    const response = await orgA.patch("/api/organizer/events/A10").send({ closingTime: "2027-05-20T00:00" });
    expect(response.status).toBe(400);
    expect(await stored("A10")).toMatchObject({ published: true, closingMinute: (await stored("A10")).closingMinute });
    expect((await orgA.patch("/api/organizer/events/A10").send({ capacity: 22, fee: 7000 })).status).toBe(200);
  });

  it("moves states across several boundaries in one clock advance", async () => {
    await create(orgA, { code: "B1", openingTime: "2027-05-02T10:00", closingTime: "2027-05-03T10:00" });
    await create(orgA, { code: "C1", format: "Competition", openingTime: "2027-05-08T10:00", closingTime: "2027-05-18T10:00" });
    await create(orgA, { code: "D1", openingTime: "2027-05-16T10:00", closingTime: "2027-05-19T23:59" });
    for (const code of ["A10", "B1", "C1", "D1"]) expect((await publish(orgA, code)).status).toBe(200);
    await create(orgA, { code: "Z9" });

    const counts = async () => (await orgA.get("/api/organizer/dashboard")).body.events;
    expect(await counts()).toEqual({ Draft: 1, Upcoming: 4, Open: 0, Closed: 0, total: 5 });
    await advance("2027-05-09T00:00"); // crosses B1 open+close, A10 open, C1 open
    expect(await counts()).toEqual({ Draft: 1, Upcoming: 1, Open: 2, Closed: 1, total: 5 });
    await advance("2027-05-19T23:58"); // everything but D1 closed; D1 open
    expect(await counts()).toEqual({ Draft: 1, Upcoming: 0, Open: 1, Closed: 3, total: 5 });
    const states = (await orgA.get("/api/organizer/events")).body.items.map((e) => `${e.code}:${e.state}`);
    expect(states).toEqual(["A10:Closed", "B1:Closed", "C1:Closed", "D1:Open", "Z9:Draft"]);
    await advance("2027-05-19T23:59"); // D1 closes at its closing minute
    expect(await counts()).toEqual({ Draft: 1, Upcoming: 0, Open: 0, Closed: 4, total: 5 });
  });
});

describe("P38 workshop constraint: at most two open registration windows per organizer", () => {
  beforeEach(setup);
  const DAY = "2027-05-12";

  it("accepts two simultaneous, rejects a third, accepts a touching window", async () => {
    expect((await workshop(orgA, "W1", DAY, "10:00", "12:00")).status).toBe(200);
    expect((await workshop(orgA, "W2", DAY, "11:00", "13:00")).status).toBe(200);
    const third = await workshop(orgA, "W3", DAY, "11:59", "12:01");
    expect(third.status).toBe(409);
    expect(third.body.message).toBe(
      "At most two of your published workshops may be open for registration at any one instant. From 2027-05-12 11:59 PKT, W1, W2, W3 would all be open."
    );
    expect((await stored("W3")).published).toBe(false);
    expect((await workshop(orgA, "W4", DAY, "12:00", "14:00")).status).toBe(200); // meets W1's closing
  });

  it("exempts competitions, drafts and other organizers during saturation", async () => {
    await workshop(orgA, "W1", DAY, "10:00", "12:00");
    await workshop(orgA, "W2", DAY, "10:00", "12:00");
    expect((await workshop(orgA, "C1", DAY, "10:00", "12:00", "Competition")).status).toBe(200);
    expect((await create(orgA, { code: "W3", openingTime: `${DAY}T10:00`, closingTime: `${DAY}T12:00` })).status).toBe(201);
    expect((await workshop(orgB, "B1", DAY, "10:00", "12:00")).status).toBe(200);
    expect((await workshop(orgB, "B2", DAY, "10:00", "12:00")).status).toBe(200);
    expect((await workshop(orgB, "B3", DAY, "10:00", "12:00")).status).toBe(409);
  });

  it("unpublishing immediately releases a place", async () => {
    await workshop(orgA, "W1", DAY, "10:00", "12:00");
    await workshop(orgA, "W2", DAY, "10:00", "12:00");
    expect((await workshop(orgA, "W3", DAY, "10:00", "12:00")).status).toBe(409);
    expect((await unpublish(orgA, "W2")).status).toBe(200);
    expect((await publish(orgA, "W3")).status).toBe(200);
  });

  it("measures simultaneity, not pairwise intersections", async () => {
    await workshop(orgA, "X", DAY, "10:00", "11:00");
    await workshop(orgA, "Y", DAY, "12:00", "13:00");
    expect((await workshop(orgA, "Z", DAY, "09:00", "14:00")).status).toBe(200);
    expect((await workshop(orgA, "Q", DAY, "10:30", "12:30")).status).toBe(409);
  });

  it("detects conflicts with future windows, not just currently open ones", async () => {
    await workshop(orgA, "F1", "2027-05-19", "08:00", "20:00");
    await workshop(orgA, "F2", "2027-05-19", "09:00", "21:00");
    // The clock is May 1: none of these windows is open yet.
    const response = await workshop(orgA, "F3", "2027-05-19", "19:59", "23:59");
    expect(response.status).toBe(409);
  });

  it("revalidates edits to a published workshop, excluding its own stored window", async () => {
    await workshop(orgA, "W1", DAY, "10:00", "12:00");
    await workshop(orgA, "W2", DAY, "10:00", "12:00");
    await workshop(orgA, "W3", DAY, "12:00", "14:00");
    // Moving W1 within its own window must not count W1 twice.
    expect((await orgA.patch("/api/organizer/events/W1").send({ openingTime: `${DAY}T10:30` })).status).toBe(200);
    // Extending W3 back to 11:00 would make three open at 11:00.
    const before = await stored("W3");
    const response = await orgA.patch("/api/organizer/events/W3").send({ openingTime: `${DAY}T11:00` });
    expect(response.status).toBe(409);
    expect((await stored("W3")).openingMinute).toBe(before.openingMinute);
  });

  it("revalidates a format change from Competition to Workshop", async () => {
    await workshop(orgA, "W1", DAY, "10:00", "12:00");
    await workshop(orgA, "W2", DAY, "10:00", "12:00");
    await workshop(orgA, "C1", DAY, "11:00", "11:30", "Competition");
    const response = await orgA.patch("/api/organizer/events/C1").send({ format: "Workshop" });
    expect(response.status).toBe(409);
    expect(await stored("C1")).toMatchObject({ format: "Competition", published: true });
    expect((await orgA.patch("/api/organizer/events/W2").send({ format: "Competition" })).status).toBe(200);
    expect((await orgA.patch("/api/organizer/events/C1").send({ format: "Workshop" })).status).toBe(200);
  });

  it("lets exactly one of two concurrent publications take the last place", async () => {
    await workshop(orgA, "W1", DAY, "10:00", "12:00");
    await create(orgA, { code: "W2", openingTime: `${DAY}T10:00`, closingTime: `${DAY}T12:00` });
    await create(orgA, { code: "W3", openingTime: `${DAY}T10:00`, closingTime: `${DAY}T12:00` });
    const results = await Promise.all([publish(orgA, "W2"), publish(orgA, "W3")]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await Event.countDocuments({ published: true })).toBe(2);
  });

  it("lets exactly one of two concurrent edits take the last place", async () => {
    await workshop(orgA, "W1", DAY, "10:00", "12:00");
    await workshop(orgA, "W2", "2027-05-13", "10:00", "12:00");
    await workshop(orgA, "W3", "2027-05-14", "10:00", "12:00");
    const results = await Promise.all([
      orgA.patch("/api/organizer/events/W2").send({ openingTime: `${DAY}T10:00`, closingTime: `${DAY}T12:00` }),
      orgA.patch("/api/organizer/events/W3").send({ openingTime: `${DAY}T10:00`, closingTime: `${DAY}T12:00` }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });
});

describe("festival date lock and event-aware date changes", () => {
  beforeEach(setup);

  it("allows a valid First Date change and rejects one that invalidates a draft", async () => {
    await create(orgA, { closingTime: "2027-05-15T12:00" });
    expect((await admin.patch("/api/admin/festival").send({ firstDate: "2027-05-16" })).status).toBe(200);
    const response = await admin.patch("/api/admin/festival").send({ firstDate: "2027-05-15" });
    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/A10/);
    expect((await festival()).firstDate).toBe("2027-05-16");
  });

  it("locks the dates on the first publication, for good", async () => {
    await create(orgA);
    expect((await festival()).datesLocked).toBe(false);
    expect((await publish(orgA, "A10")).status).toBe(200);
    expect((await festival()).datesLocked).toBe(true);
    expect((await admin.get("/api/admin/dashboard")).body.festival.datesLocked).toBe(true);

    expect((await unpublish(orgA, "A10")).status).toBe(200);
    await Event.deleteMany({}); // even with no events left at all
    await reconnectTestDatabase();
    expect((await festival()).datesLocked).toBe(true);
    expect((await admin.patch("/api/admin/festival").send({ firstDate: "2027-06-01" })).status).toBe(409);
    expect((await admin.patch("/api/admin/festival").send({ title: "Renamed" })).status).toBe(200);
  });

  it("rolls everything back when a publication is rejected", async () => {
    await workshop(orgA, "W1", "2027-05-12", "10:00", "12:00");
    await workshop(orgA, "W2", "2027-05-12", "10:00", "12:00");
    await create(orgA, { code: "W3", openingTime: "2027-05-12T10:00", closingTime: "2027-05-12T12:00" });
    const before = { events: await Event.find().sort({ code: 1 }).lean(), counts: (await admin.get("/api/admin/dashboard")).body.events };
    expect((await publish(orgA, "W3")).status).toBe(409);
    expect(await Event.find().sort({ code: 1 }).lean()).toEqual(before.events);
    expect((await admin.get("/api/admin/dashboard")).body.events).toEqual(before.counts);
  });
});

describe("dashboard counts come from stored records", () => {
  beforeEach(setup);

  it("organizer counts are per owner; administrator counts are festival-wide with drafts", async () => {
    await workshop(orgA, "A1", "2027-05-02", "10:00", "12:00");
    await workshop(orgA, "A2", "2027-05-12", "10:00", "12:00");
    await create(orgA, { code: "A3" });
    await workshop(orgB, "B1", "2027-05-01", "09:30", "10:00", "Competition");
    await create(orgB, { code: "B2" });
    await advance("2027-05-02T11:00");

    expect((await orgA.get("/api/organizer/dashboard")).body.events).toEqual({ Draft: 1, Upcoming: 1, Open: 1, Closed: 0, total: 3 });
    expect((await orgB.get("/api/organizer/dashboard")).body.events).toEqual({ Draft: 1, Upcoming: 0, Open: 0, Closed: 1, total: 2 });
    expect((await admin.get("/api/admin/dashboard")).body.events).toEqual({ Draft: 2, Upcoming: 1, Open: 1, Closed: 1, total: 5 });
    expect((await orgA.get("/api/organizer/dashboard")).body.festival.clock).toBe("2027-05-02T11:00");
  });
});
