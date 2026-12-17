import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../../app.js";
import Event from "../../models/organizer/Event.js";
import Festival from "../../models/admin/Festival.js";
import { ALL_CODES, fixtureBody, PUBLISHED_EVENTS, seedFixture } from "../../seed/fixture.js";
import { sortCatalog } from "../../services/catalog.js";
import { createEvent, publishEvent } from "../../services/eventWrites.js";
import { configureFestival } from "../../services/festivalWrites.js";
import { parseFestivalDateTime } from "../../utils/clock.js";
import { EVENT_FIELDS, readEventFields } from "../../utils/eventInput.js";
import { FieldErrors } from "../../utils/validation.js";
import { testConfig } from "../helpers/testConfig.js";
import { clearTestDatabase, connectTestDatabase, disconnectTestDatabase } from "../helpers/testDatabase.js";
import { browser, createAccount, signedInAs } from "../helpers/accounts.js";

const app = createApp({ config: testConfig });

beforeAll(connectTestDatabase);
afterAll(disconnectTestDatabase);
beforeEach(clearTestDatabase);

// RELEASE.md fixture on the isolated test database: festival May 20–22 2027, final
// clock May 10 12:00 PKT. Never run against a live database.
const FIRST_DATE = "2027-05-20";
let admin, orgA, orgB, ownerA, ownerB;

async function seed() {
  ownerA = await createAccount("Organizer", { name: "Organizer Alpha", email: "alpha@example.com" });
  ownerB = await createAccount("Organizer", { name: "Organizer Beta", email: "beta@example.com" });
  expect(await seedFixture({ firstDate: FIRST_DATE, owners: { A: ownerA, B: ownerB } })).toBe("seeded");
  ({ client: admin } = await signedInAs(app, "Administrator"));
  orgA = browser(app);
  orgB = browser(app);
  await orgA.post("/api/auth/signin").send({ email: "alpha@example.com", password: "correct horse battery staple" });
  await orgB.post("/api/auth/signin").send({ email: "beta@example.com", password: "correct horse battery staple" });
}

const visitor = () => browser(app);
const catalog = (params = {}) => visitor().get("/api/events").query(params);
const codes = (response) => response.body.items.map((item) => item.code);
const advance = (clock) => admin.post("/api/admin/festival/advance-clock").send({ clock });

describe("seed fixture (RELEASE.md)", () => {
  beforeEach(seed);

  it("produces the documented states, owners and counts", async () => {
    const dashboard = (await admin.get("/api/admin/dashboard")).body;
    expect(dashboard.festival).toMatchObject({ clock: "2027-05-10T12:00", firstDate: FIRST_DATE, datesLocked: true });
    expect(dashboard.events).toEqual({ Draft: 2, Upcoming: 3, Open: 2, Closed: 2, total: 9 });
    expect((await orgA.get("/api/organizer/dashboard")).body.events).toEqual({ Draft: 1, Upcoming: 1, Open: 2, Closed: 1, total: 5 });
    expect((await orgB.get("/api/organizer/dashboard")).body.events).toEqual({ Draft: 1, Upcoming: 2, Open: 0, Closed: 1, total: 4 });
  });

  it("re-running on seeded data changes nothing", async () => {
    const before = await Event.find().sort({ code: 1 }).lean();
    const festivalBefore = await Festival.findById("festival").lean();
    expect(await seedFixture({ firstDate: FIRST_DATE, owners: { A: ownerA, B: ownerB } })).toBe("already-seeded");
    expect(await Event.find().sort({ code: 1 }).lean()).toEqual(before);
    expect(await Festival.findById("festival").lean()).toEqual(festivalBefore);
  });

  it("refuses partly filled data without changes", async () => {
    await Event.deleteOne({ code: "F1" });
    const count = await Event.countDocuments();
    await expect(seedFixture({ firstDate: FIRST_DATE, owners: { A: ownerA, B: ownerB } })).rejects.toThrow(/nothing was changed/);
    expect(await Event.countDocuments()).toBe(count);
  });

  it("matches the RELEASE.md table times exactly for May 20 2027", () => {
    const f1 = fixtureBody(PUBLISHED_EVENTS.find((e) => e.code === "F1"), FIRST_DATE);
    expect([f1.openingTime, f1.closingTime]).toEqual(["2027-05-11T12:00", "2027-05-19T23:59"]);
    const d1 = fixtureBody(PUBLISHED_EVENTS.find((e) => e.code === "D1"), FIRST_DATE);
    expect([d1.openingTime, d1.closingTime]).toEqual(["2027-05-10T12:01", "2027-05-10T13:00"]);
    expect(ALL_CODES).toHaveLength(9);
  });
});

describe("T02 Home", () => {
  it("shows zero and no deadlines before any publication", async () => {
    const response = await visitor().get("/api/home");
    expect(response.body).toEqual({ festival: null, publishedTotal: 0, deadlines: [] });
  });

  it("shows the published total and the next three deadlines D1, A10, A2", async () => {
    await seed();
    const body = (await visitor().get("/api/home")).body;
    expect(body.festival).toMatchObject({ profileId: "P38", days: ["2027-05-20", "2027-05-21", "2027-05-22"], clock: "2027-05-10T12:00" });
    expect(body.publishedTotal).toBe(7);
    expect(body.deadlines.map((d) => d.code)).toEqual(["D1", "A10", "A2"]);
    expect(body.deadlines[0]).toMatchObject({ title: "Design Lab", closingTime: "2027-05-10T13:00", state: "Upcoming", organizer: "Organizer Beta" });
    expect(JSON.stringify(body)).not.toMatch(/ownerId|A3|B2/);
  });

  it("lists fewer than three, then none, as deadlines pass (strictly after the clock)", async () => {
    await seed();
    await advance("2027-05-14T09:00"); // E1 closes exactly now: not strictly after
    expect((await visitor().get("/api/home")).body.deadlines.map((d) => d.code)).toEqual(["F1"]);
    await advance("2027-05-19T23:59");
    const body = (await visitor().get("/api/home")).body;
    expect(body.deadlines).toEqual([]);
    expect(body.publishedTotal).toBe(7);
  });
});

describe("T17 Events catalog", () => {
  beforeEach(seed);

  it("default order, total before pagination and six per page", async () => {
    const first = await catalog();
    expect(first.status).toBe(200);
    expect(codes(first)).toEqual(["A10", "A2", "C1", "B1", "D1", "E1"]);
    expect(first.body).toMatchObject({ total: 7, page: 1, pageSize: 6 });
    const second = await catalog({ page: 2 });
    expect(codes(second)).toEqual(["F1"]);
    expect(second.body.total).toBe(7);
    expect((await catalog({ page: 3 })).body).toMatchObject({ items: [], total: 7 });
  });

  it("returns every required result field and no private ones", async () => {
    const item = (await catalog()).body.items[0];
    expect(item).toMatchObject({ code: "A10", title: "Circuit Lab", format: "Workshop", fee: 0, closingTime: "2027-05-11T12:00", state: "Open" });
    expect(item).not.toHaveProperty("published");
    expect(item).not.toHaveProperty("ownerId");
  });

  it("combines trimmed case-insensitive title search with Format and State", async () => {
    const response = await catalog({ q: "  LaB  ", format: "Workshop", state: "Open" });
    expect(codes(response)).toEqual(["A10", "A2"]);
    expect(response.body.total).toBe(2);
    expect(codes(await catalog({ q: "lab" }))).toEqual(["A10", "A2", "D1", "F1"]);
    expect(codes(await catalog({ format: "Competition" }))).toEqual(["C1", "B1", "E1"]);
    expect(codes(await catalog({ state: "Upcoming" }))).toEqual(["D1", "E1", "F1"]);
  });

  it("searches titles only, literally", async () => {
    expect((await catalog({ q: "B1" })).body.total).toBe(0);
    expect((await catalog({ q: ".*" })).body.total).toBe(0);
    expect((await catalog({ q: "(" })).body.total).toBe(0);
  });

  it("never lists drafts and shows count 0 when nothing matches", async () => {
    expect((await catalog({ q: "Quantum" })).body).toMatchObject({ items: [], total: 0 });
    expect((await catalog({ q: "Hack Night" })).body.total).toBe(0);
  });

  it("rejects invalid filters, sorts, Draft state and pages with a reason", async () => {
    for (const params of [{ state: "Draft" }, { format: "Talk" }, { sort: "title" }, { page: "0" }, { page: "1.5" }, { page: "x" }]) {
      const response = await catalog(params);
      expect(response.status).toBe(400);
      expect(response.body.message).toBeTruthy();
    }
    expect((await visitor().get("/api/events?q=a&q=b")).status).toBe(400);
  });
});

describe("T18 explicit sorts", () => {
  beforeEach(seed);

  it("fee descending starts B1, F1, C1, D1", async () => {
    const response = await catalog({ sort: "fee-desc" });
    expect(codes(response).slice(0, 4)).toEqual(["B1", "F1", "C1", "D1"]);
  });

  it("closing ascending starts C1, B1, D1 and ignores state grouping", async () => {
    expect(codes(await catalog({ sort: "closing-asc" }))).toEqual(["C1", "B1", "D1", "A10", "A2", "E1"]);
    expect(codes(await catalog({ sort: "closing-desc" }))).toEqual(["F1", "E1", "A10", "A2", "D1", "B1"]);
  });

  it("A10 precedes A2 on ties in either direction", async () => {
    expect(codes(await catalog({ sort: "fee-asc" })).slice(0, 2)).toEqual(["A10", "A2"]);
    const desc = codes(await catalog({ sort: "fee-desc", page: 2 }));
    expect(desc).toEqual(["A2"]);
    expect(codes(await catalog({ sort: "fee-desc" })).slice(-1)).toEqual(["A10"]);
  });

  it("sortCatalog compares codes as text", () => {
    const items = [
      { code: "B", fee: 1, closingMinute: 1, state: "Open" },
      { code: "A2", fee: 1, closingMinute: 1, state: "Open" },
      { code: "A10", fee: 1, closingMinute: 1, state: "Open" },
    ];
    for (const sort of ["", "fee-asc", "fee-desc", "closing-asc", "closing-desc"]) {
      expect(sortCatalog(items, sort).map((i) => i.code)).toEqual(["A10", "A2", "B"]);
    }
  });
});

describe("Event Details", () => {
  beforeEach(seed);

  it("returns every public field, the organizer's name, state and entry unit", async () => {
    const response = await visitor().get("/api/events/B1");
    expect(response.status).toBe(200);
    expect(response.body.event).toEqual({
      code: "B1", title: "Robot Race", format: "Competition", capacity: 10, entryUnit: "teams", fee: 7000,
      description: PUBLISHED_EVENTS.find((e) => e.code === "B1").description,
      openingTime: "2027-05-03T09:00", closingTime: "2027-05-10T12:00",
      openingMinute: expect.any(Number), closingMinute: expect.any(Number),
      state: "Closed", organizer: "Organizer Beta",
    });
    expect((await visitor().get("/api/events/A10")).body.event).toMatchObject({ entryUnit: "attendees", state: "Open", organizer: "Organizer Alpha" });
  });

  it("hides drafts and unknown codes, even from their owner, as not found", async () => {
    for (const client of [visitor(), orgA, admin]) {
      const response = await client.get("/api/events/A3");
      expect(response.status).toBe(404);
      expect(response.body.message).toBe("Event A3 was not found.");
      expect(JSON.stringify(response.body)).not.toMatch(/Quantum/);
    }
    expect((await visitor().get("/api/events/ZZ9")).status).toBe(404);
    // Codes are exact: lowercase does not find A10.
    expect((await visitor().get("/api/events/a10")).status).toBe(404);
  });

  it("an unpublished event disappears from details, catalog and Home", async () => {
    const response = await orgB.post("/api/organizer/events/D1/unpublish");
    expect(response.status).toBe(200);
    expect((await visitor().get("/api/events/D1")).status).toBe(404);
    expect(codes(await catalog({ state: "Upcoming" }))).toEqual(["E1", "F1"]);
    const home = (await visitor().get("/api/home")).body;
    expect(home.publishedTotal).toBe(6);
    expect(home.deadlines.map((d) => d.code)).toEqual(["A10", "A2", "E1"]);
  });
});

describe("T04 Participant Dashboard", () => {
  beforeEach(seed);

  it("shows personal details, the stored clock and only A10 and A2", async () => {
    const { client } = await signedInAs(app, "Participant", { name: "Sara", email: "sara@example.com" });
    const body = (await client.get("/api/participant/dashboard")).body;
    expect(body.user).toEqual({ name: "Sara", email: "sara@example.com", role: "Participant", university: "COMSATS", division: "A" });
    expect(body.festival.clock).toBe("2027-05-10T12:00");
    expect(body.openEvents.map((e) => e.code)).toEqual(["A10", "A2"]);
    expect(body.openEvents.every((e) => e.state === "Open")).toBe(true);
  });
});

describe("T14 state transitions agree everywhere after clock advances", () => {
  it("May 10 11:59 → 12:00 → 12:01, then May 15", async () => {
    // The published fixture events, with the clock left at May 01 09:00 so the test can
    // step through the boundaries itself.
    ownerA = await createAccount("Organizer", { name: "Organizer Alpha", email: "alpha@example.com" });
    ownerB = await createAccount("Organizer", { name: "Organizer Beta", email: "beta@example.com" });
    ({ client: admin } = await signedInAs(app, "Administrator"));
    await configureFestival({ title: "University Technology Festival", firstDate: FIRST_DATE, clockMinute: parseFestivalDateTime("2027-05-01T09:00") });
    const owners = { A: ownerA, B: ownerB };
    for (const event of PUBLISHED_EVENTS) {
      const errors = new FieldErrors();
      await createEvent(owners[event.owner]._id, readEventFields(fixtureBody(event, FIRST_DATE), EVENT_FIELDS, errors));
      await publishEvent(owners[event.owner]._id, event.code);
    }
    const { client: participant } = await signedInAs(app, "Participant");

    const stateOf = async (code) => (await visitor().get(`/api/events/${code}`)).body.event.state;
    const listed = async () => Object.fromEntries((await catalog()).body.items.concat((await catalog({ page: 2 })).body.items).map((e) => [e.code, e.state]));

    expect((await advance("2027-05-10T11:59")).status).toBe(200);
    expect([await stateOf("B1"), await stateOf("A2")]).toEqual(["Open", "Upcoming"]);

    expect((await advance("2027-05-10T12:00")).status).toBe(200);
    expect([await stateOf("B1"), await stateOf("A2")]).toEqual(["Closed", "Open"]);

    expect((await advance("2027-05-10T12:01")).status).toBe(200);
    expect(await stateOf("D1")).toBe("Open");
    expect((await participant.get("/api/participant/dashboard")).body.openEvents.map((e) => e.code)).toEqual(["D1", "A10", "A2"]);

    expect((await advance("2027-05-15T00:00")).status).toBe(200);
    const states = await listed();
    expect(states).toEqual({ A10: "Closed", A2: "Closed", B1: "Closed", C1: "Closed", D1: "Closed", E1: "Closed", F1: "Open" });
    for (const code of Object.keys(states)) expect(await stateOf(code)).toBe(states[code]);
    expect((await visitor().get("/api/home")).body.deadlines.map((d) => d.code)).toEqual(["F1"]);
    expect((await participant.get("/api/participant/dashboard")).body.openEvents.map((e) => e.code)).toEqual(["F1"]);
    expect((await admin.get("/api/admin/dashboard")).body.events).toMatchObject({ Open: 1, Closed: 6, Upcoming: 0 });
    // Default order after the jump: Open first, then Closed by closing time and code.
    expect(codes(await catalog())).toEqual(["F1", "C1", "B1", "D1", "A10", "A2"]);
  });
});
