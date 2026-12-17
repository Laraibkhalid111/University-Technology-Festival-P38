import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../../app.js";
import Festival from "../../models/admin/Festival.js";
import {
  DATES_LOCKED_MESSAGE,
  NOT_CONFIGURED_MESSAGE,
  lockFestivalDates,
  withFestivalTransaction,
} from "../../services/festivalWrites.js";
import { parseFestivalDateTime } from "../../utils/clock.js";
import { testConfig } from "../helpers/testConfig.js";
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
  reconnectTestDatabase,
} from "../helpers/testDatabase.js";
import { browser, createAccount, signedInAs } from "../helpers/accounts.js";

const app = createApp({ config: testConfig });

beforeAll(connectTestDatabase);
afterAll(disconnectTestDatabase);
beforeEach(clearTestDatabase);
afterEach(() => vi.useRealTimers());

// Illustrative sample values for isolated tests only (not business rules).
const SAMPLE = { title: "  University Technology Festival  ", firstDate: "2027-05-20", initialClock: "2027-05-01T09:00" };
const minute = (text) => parseFestivalDateTime(text);

async function adminWithFestival(overrides = {}) {
  const { client } = await signedInAs(app, "Administrator");
  const response = await client.put("/api/admin/festival").send({ ...SAMPLE, ...overrides });
  expect(response.status).toBe(201);
  return client;
}

async function storedFestival() {
  return (await Festival.findById("festival").lean()) ?? null;
}

describe("festival setup (PUT /api/admin/festival)", () => {
  it("saves title, first date and initial clock and returns the three days in Pakistan time", async () => {
    const { client } = await signedInAs(app, "Administrator");
    const response = await client.put("/api/admin/festival").send(SAMPLE);
    expect(response.status).toBe(201);
    expect(response.body.message).toBe("Festival saved.");
    expect(response.body.festival).toEqual({
      title: "University Technology Festival",
      profileId: "P38",
      firstDate: "2027-05-20",
      days: ["2027-05-20", "2027-05-21", "2027-05-22"],
      clock: "2027-05-01T09:00",
      clockMinute: Date.UTC(2027, 4, 1, 4, 0) / 60000,
      datesLocked: false,
    });
    const stored = await storedFestival();
    expect(stored).toMatchObject({ title: "University Technology Festival", profileId: "P38", datesLocked: false });
    expect(stored.clockMinute).toBe(minute("2027-05-01T09:00"));
  });

  it("handles month and year rollover and leap days", async () => {
    const client = await adminWithFestival({ firstDate: "2027-12-31" });
    let response = await client.get("/api/admin/dashboard");
    expect(response.body.festival.days).toEqual(["2027-12-31", "2028-01-01", "2028-01-02"]);
    response = await client.patch("/api/admin/festival").send({ firstDate: "2028-02-28" });
    expect(response.body.festival.days).toEqual(["2028-02-28", "2028-02-29", "2028-03-01"]);
    response = await client.patch("/api/admin/festival").send({ firstDate: "2027-02-27" });
    expect(response.body.festival.days).toEqual(["2027-02-27", "2027-02-28", "2027-03-01"]);
  });

  it("can be configured only once", async () => {
    const client = await adminWithFestival();
    const response = await client
      .put("/api/admin/festival")
      .send({ title: "Other", firstDate: "2027-06-01", initialClock: "2027-05-30T10:00" });
    expect(response.status).toBe(409);
    expect((await storedFestival()).title).toBe("University Technology Festival");
    expect((await storedFestival()).firstDate).toBe("2027-05-20");
  });

  it("lists every missing field and stores nothing", async () => {
    const { client } = await signedInAs(app, "Administrator");
    const response = await client.put("/api/admin/festival").send({ title: "  ", firstDate: "", initialClock: "" });
    expect(response.status).toBe(400);
    expect(response.body.fieldErrors).toEqual({
      title: "Festival Title is required.",
      firstDate: "First Date is required.",
      initialClock: "Initial Festival Clock is required.",
    });
    expect(await storedFestival()).toBeNull();
  });

  it.each([
    [{ firstDate: "2027-02-29" }, "firstDate"],
    [{ firstDate: "2027-04-31" }, "firstDate"],
    [{ firstDate: "20-05-2027" }, "firstDate"],
    [{ initialClock: "2027-05-01T09:00:00" }, "initialClock"],
    [{ initialClock: "2027-05-01T24:00" }, "initialClock"],
    [{ initialClock: "2027-05-01 09:00" }, "initialClock"],
    [{ initialClock: "2027-05-01T09:00+05:00" }, "initialClock"],
    [{ initialClock: 1777000000 }, "initialClock"],
  ])("rejects invalid %j", async (override, field) => {
    const { client } = await signedInAs(app, "Administrator");
    const response = await client.put("/api/admin/festival").send({ ...SAMPLE, ...override });
    expect(response.status).toBe(400);
    expect(Object.keys(response.body.fieldErrors)).toEqual([field]);
    expect(await storedFestival()).toBeNull();
  });

  it.each([{ profileId: "P39" }, { datesLocked: true }, { clockMinute: 5 }, { revision: 9 }])(
    "refuses fields the administrator cannot set: %j",
    async (extra) => {
      const { client } = await signedInAs(app, "Administrator");
      const response = await client.put("/api/admin/festival").send({ ...SAMPLE, ...extra });
      expect(response.status).toBe(400);
      expect(await storedFestival()).toBeNull();
    }
  );
});

describe("Save (PATCH /api/admin/festival)", () => {
  it("is rejected before setup", async () => {
    const { client } = await signedInAs(app, "Administrator");
    const response = await client.patch("/api/admin/festival").send({ title: "New" });
    expect(response.status).toBe(409);
    expect(response.body.message).toBe(NOT_CONFIGURED_MESSAGE);
  });

  it("changes the title and the first date, never the clock", async () => {
    const client = await adminWithFestival();
    const response = await client.patch("/api/admin/festival").send({ title: " Renamed ", firstDate: "2027-06-10" });
    expect(response.status).toBe(200);
    expect(response.body.festival).toMatchObject({
      title: "Renamed",
      firstDate: "2027-06-10",
      days: ["2027-06-10", "2027-06-11", "2027-06-12"],
      clock: "2027-05-01T09:00",
    });
  });

  it.each([{ initialClock: "2027-05-02T09:00" }, { clock: "2027-05-02T09:00" }, { profileId: "X" }])(
    "cannot change other fields: %j",
    async (body) => {
      const client = await adminWithFestival();
      const response = await client.patch("/api/admin/festival").send(body);
      expect(response.status).toBe(400);
      expect((await storedFestival()).clockMinute).toBe(minute("2027-05-01T09:00"));
      expect((await storedFestival()).profileId).toBe("P38");
    }
  );

  it("rejects an empty change, a blank title and an impossible date without saving", async () => {
    const client = await adminWithFestival();
    expect((await client.patch("/api/admin/festival").send({})).status).toBe(400);
    expect((await client.patch("/api/admin/festival").send({ title: " " })).status).toBe(400);
    const response = await client.patch("/api/admin/festival").send({ title: "Kept?", firstDate: "2027-02-29" });
    expect(response.status).toBe(400);
    expect(response.body.fieldErrors.firstDate).toMatch(/real calendar date/);
    expect(await storedFestival()).toMatchObject({ title: "University Technology Festival", firstDate: "2027-05-20" });
  });

  it("rejects a first date that would invalidate an existing event, at the exact midnight boundary", async () => {
    const client = await adminWithFestival();
    // An event record as Phase 4 will store it: closing time in epoch minutes.
    await mongoose.connection.collection("events").insertOne({ code: "A10", closingMinute: minute("2027-05-15T12:00") });

    let response = await client.patch("/api/admin/festival").send({ firstDate: "2027-05-15" });
    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/A10/);
    expect((await storedFestival()).firstDate).toBe("2027-05-20");

    await mongoose.connection.collection("events").updateOne({ code: "A10" }, { $set: { closingMinute: minute("2027-05-16T00:00") } });
    response = await client.patch("/api/admin/festival").send({ firstDate: "2027-05-16" });
    expect(response.status).toBe(409);

    await mongoose.connection.collection("events").updateOne({ code: "A10" }, { $set: { closingMinute: minute("2027-05-15T23:59") } });
    response = await client.patch("/api/admin/festival").send({ firstDate: "2027-05-16" });
    expect(response.status).toBe(200);
    expect(response.body.festival.firstDate).toBe("2027-05-16");
  });
});

describe("Advance Clock (POST /api/admin/festival/advance-clock)", () => {
  it("is rejected before setup", async () => {
    const { client } = await signedInAs(app, "Administrator");
    const response = await client.post("/api/admin/festival/advance-clock").send({ clock: "2027-05-02T09:00" });
    expect(response.status).toBe(409);
  });

  it("moves to a strictly later minute, including one minute later and far jumps", async () => {
    const client = await adminWithFestival();
    let response = await client.post("/api/admin/festival/advance-clock").send({ clock: "2027-05-01T09:01" });
    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Festival clock advanced.");
    expect(response.body.festival.clock).toBe("2027-05-01T09:01");
    // A single advance may cross many boundaries: past the festival and into a new year.
    response = await client.post("/api/admin/festival/advance-clock").send({ clock: "2028-03-01T00:00" });
    expect(response.status).toBe(200);
    expect(response.body.festival.clock).toBe("2028-03-01T00:00");
    expect((await storedFestival()).clockMinute).toBe(minute("2028-03-01T00:00"));
  });

  it.each([
    ["equal", "2027-05-01T09:00"],
    ["one minute earlier", "2027-05-01T08:59"],
    ["a year earlier", "2026-05-01T09:00"],
  ])("rejects an %s time and keeps the stored clock", async (_label, clock) => {
    const client = await adminWithFestival();
    const response = await client.post("/api/admin/festival/advance-clock").send({ clock });
    expect(response.status).toBe(400);
    expect(response.body.fieldErrors.clock).toBe(
      "Festival Clock must be later than the current festival clock (2027-05-01 09:00 PKT)."
    );
    expect((await storedFestival()).clockMinute).toBe(minute("2027-05-01T09:00"));
  });

  it.each(["", "2027-05-01T09:00:59", "2027-02-29T10:00", "soon", null])("rejects invalid input %j", async (clock) => {
    const client = await adminWithFestival();
    const response = await client.post("/api/admin/festival/advance-clock").send({ clock });
    expect(response.status).toBe(400);
    expect(response.body.fieldErrors.clock).toBeDefined();
    expect((await storedFestival()).clockMinute).toBe(minute("2027-05-01T09:00"));
  });

  it("never moves backwards under concurrent advances", async () => {
    const client = await adminWithFestival();
    const times = ["2027-05-03T10:00", "2027-05-02T10:00", "2027-05-05T10:00", "2027-05-04T10:00", "2027-05-02T11:00"];
    const responses = await Promise.all(
      times.map((clock) => client.post("/api/admin/festival/advance-clock").send({ clock }))
    );
    for (const response of responses) expect([200, 400]).toContain(response.status);
    expect(responses.some((response) => response.status === 200)).toBe(true);
    expect((await storedFestival()).clockMinute).toBe(minute("2027-05-05T10:00"));
  });
});

describe("stored clock persistence", () => {
  it("survives a server restart unchanged", async () => {
    const client = await adminWithFestival();
    await client.post("/api/admin/festival/advance-clock").send({ clock: "2027-05-07T14:35" });

    await reconnectTestDatabase();
    const restarted = createApp({ config: testConfig });
    const response = await browser(restarted).get("/api/home");
    expect(response.status).toBe(200);
    expect(response.body.festival.clock).toBe("2027-05-07T14:35");
    // The administrator's session is also stored, so it still works after the restart.
    const dashboard = await client.get("/api/admin/dashboard");
    expect(dashboard.body.festival.clock).toBe("2027-05-07T14:35");
  });

  it("ignores the real clock: moving system time does not change festival time", async () => {
    const client = await adminWithFestival();
    vi.useFakeTimers({ toFake: ["Date"] });
    for (const now of ["2030-01-01T00:00:00Z", "2001-06-15T12:00:00Z", "2027-05-22T23:59:00Z"]) {
      vi.setSystemTime(new Date(now));
      const response = await browser(app).get("/api/home");
      expect(response.body.festival.clock).toBe("2027-05-01T09:00");
    }
    vi.useRealTimers();
    expect((await client.get("/api/admin/dashboard")).body.festival.clock).toBe("2027-05-01T09:00");
  });
});

describe("permanent date lock (prepared for first publication)", () => {
  it("locks first-date changes for good; the title, clock and same date still save", async () => {
    const client = await adminWithFestival();
    await withFestivalTransaction(async (_festival, session) => lockFestivalDates(session));

    let response = await client.get("/api/admin/dashboard");
    expect(response.body.festival.datesLocked).toBe(true);

    response = await client.patch("/api/admin/festival").send({ firstDate: "2027-06-01" });
    expect(response.status).toBe(409);
    expect(response.body.message).toBe(DATES_LOCKED_MESSAGE);
    expect(response.body.fieldErrors.firstDate).toBe(DATES_LOCKED_MESSAGE);

    response = await client.patch("/api/admin/festival").send({ title: "Still editable", firstDate: "2027-05-20" });
    expect(response.status).toBe(200);
    expect(response.body.festival.title).toBe("Still editable");

    response = await client.post("/api/admin/festival/advance-clock").send({ clock: "2027-05-10T08:00" });
    expect(response.status).toBe(200);

    await reconnectTestDatabase();
    expect((await storedFestival()).datesLocked).toBe(true);
    expect((await storedFestival()).firstDate).toBe("2027-05-20");
  });

  it("is rolled back when the transaction that locks fails", async () => {
    await adminWithFestival();
    await expect(
      withFestivalTransaction(async (_festival, session) => {
        await lockFestivalDates(session);
        throw new Error("publication rejected");
      })
    ).rejects.toThrow("publication rejected");
    expect((await storedFestival()).datesLocked).toBe(false);
  });

  it("serializes festival writes through the revision counter", async () => {
    const client = await adminWithFestival();
    const before = (await storedFestival()).revision;
    await client.patch("/api/admin/festival").send({ title: "A" });
    await client.post("/api/admin/festival/advance-clock").send({ clock: "2027-05-02T09:00" });
    expect((await storedFestival()).revision).toBe(before + 2);
  });
});

describe("festival information on Home and dashboards", () => {
  it("Home is public and shows nothing invented before setup", async () => {
    const response = await browser(app).get("/api/home");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ festival: null, publishedTotal: 0, deadlines: [] });
  });

  it("Home and the participant and organizer dashboards show the same stored clock", async () => {
    const admin = await adminWithFestival();
    await admin.post("/api/admin/festival/advance-clock").send({ clock: "2027-05-12T16:45" });
    const expected = {
      title: "University Technology Festival",
      profileId: "P38",
      firstDate: "2027-05-20",
      days: ["2027-05-20", "2027-05-21", "2027-05-22"],
      clock: "2027-05-12T16:45",
      clockMinute: minute("2027-05-12T16:45"),
    };

    expect((await browser(app).get("/api/home")).body).toEqual({ festival: expected, publishedTotal: 0, deadlines: [] });
    const { client: participant } = await signedInAs(app, "Participant");
    expect((await participant.get("/api/participant/dashboard")).body).toMatchObject({ festival: expected, openEvents: [] });
    const { client: organizer } = await signedInAs(app, "Organizer");
    expect((await organizer.get("/api/organizer/dashboard")).body.festival).toEqual(expected);
    expect((await admin.get("/api/admin/dashboard")).body.festival).toEqual({ ...expected, datesLocked: false });
  });

  it("dashboards report an unconfigured festival as null", async () => {
    const { client: participant } = await signedInAs(app, "Participant");
    expect((await participant.get("/api/participant/dashboard")).body).toMatchObject({ festival: null, openEvents: [] });
    const { client: organizer } = await signedInAs(app, "Organizer");
    expect((await organizer.get("/api/organizer/dashboard")).body.festival).toBeNull();
  });
});

describe("account totals by role (Admin Dashboard)", () => {
  it("counts every stored account by role, including zero roles", async () => {
    const { client } = await signedInAs(app, "Administrator");
    let response = await client.get("/api/admin/dashboard");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      festival: null,
      accounts: { Participant: 0, Organizer: 0, Judge: 0, Administrator: 1, total: 1 },
      events: { Draft: 0, Upcoming: 0, Open: 0, Closed: 0, total: 0 },
    });

    await createAccount("Participant", { email: "p1@example.com" });
    await createAccount("Participant", { email: "p2@example.com" });
    await createAccount("Participant", { email: "p3@example.com" });
    await createAccount("Organizer", { email: "o1@example.com" });
    await createAccount("Organizer", { email: "o2@example.com" });
    await client.post("/api/admin/users").send({ name: "J", email: "j@example.com", password: "pw", role: "Judge" });

    response = await client.get("/api/admin/dashboard");
    expect(response.body.accounts).toEqual({ Participant: 3, Organizer: 2, Judge: 1, Administrator: 1, total: 7 });
  });
});
