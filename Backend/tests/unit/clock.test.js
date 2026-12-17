import { describe, expect, it } from "vitest";

import {
  festivalDays,
  firstDateMidnightMinute,
  formatFestivalMinute,
  parseFestivalDate,
  parseFestivalDateTime,
} from "../../utils/clock.js";

const utcMinute = (...parts) => Date.UTC(...parts) / 60000;

describe("festival calendar: three consecutive days", () => {
  it.each([
    ["2027-05-20", ["2027-05-20", "2027-05-21", "2027-05-22"]],
    ["2027-01-30", ["2027-01-30", "2027-01-31", "2027-02-01"]],
    ["2027-02-27", ["2027-02-27", "2027-02-28", "2027-03-01"]],
    ["2028-02-28", ["2028-02-28", "2028-02-29", "2028-03-01"]],
    ["2028-02-29", ["2028-02-29", "2028-03-01", "2028-03-02"]],
    ["2027-04-29", ["2027-04-29", "2027-04-30", "2027-05-01"]],
    ["2027-12-30", ["2027-12-30", "2027-12-31", "2028-01-01"]],
    ["2027-12-31", ["2027-12-31", "2028-01-01", "2028-01-02"]],
    ["2100-02-27", ["2100-02-27", "2100-02-28", "2100-03-01"]],
    ["2000-02-28", ["2000-02-28", "2000-02-29", "2000-03-01"]],
  ])("%s spans %j", (first, days) => {
    expect(festivalDays(first)).toEqual(days);
  });
});

describe("strict Pakistan date parsing", () => {
  it.each(["2028-02-29", "2000-02-29", "2027-12-31", "2027-01-01"])("accepts real date %s", (text) => {
    expect(parseFestivalDate(text)).not.toBeNull();
  });

  it.each([
    "2027-02-29", // not a leap year
    "2100-02-29", // century, not a leap year
    "2027-04-31",
    "2027-13-01",
    "2027-00-10",
    "2027-05-00",
    "2027-5-20",
    "27-05-20",
    "2027/05/20",
    "20-05-2027",
    " 2027-05-20",
    "2027-05-20 ",
    "2027-05-20T00:00",
    "",
    null,
    undefined,
    20270520,
  ])("rejects %j", (text) => {
    expect(parseFestivalDate(text)).toBeNull();
  });
});

describe("strict Pakistan date-time parsing (one-minute precision)", () => {
  it("reads values as Pakistan time (UTC+5)", () => {
    expect(parseFestivalDateTime("2027-05-01T09:00")).toBe(utcMinute(2027, 4, 1, 4, 0));
    expect(parseFestivalDateTime("2027-05-20T00:00")).toBe(utcMinute(2027, 4, 19, 19, 0));
    expect(parseFestivalDateTime("2028-01-01T04:59")).toBe(utcMinute(2027, 11, 31, 23, 59));
  });

  it("keeps whole minutes and orders consecutive minutes one apart", () => {
    const a = parseFestivalDateTime("2027-12-31T23:59");
    const b = parseFestivalDateTime("2028-01-01T00:00");
    expect(Number.isInteger(a)).toBe(true);
    expect(b - a).toBe(1);
  });

  it("accepts leap-day times only in leap years", () => {
    expect(parseFestivalDateTime("2028-02-29T12:30")).toBe(utcMinute(2028, 1, 29, 7, 30));
    expect(parseFestivalDateTime("2027-02-29T12:30")).toBeNull();
  });

  it.each([
    "2027-05-01T09:00:00", // seconds are not accepted
    "2027-05-01T09:00:30",
    "2027-05-01T9:00",
    "2027-05-01 09:00",
    "2027-05-01T24:00",
    "2027-05-01T23:60",
    "2027-05-01T25:00",
    "2027-05-32T09:00",
    "2027-05-01T09:00Z",
    "2027-05-01T09:00+05:00",
    "2027-05-01",
    "",
    "tomorrow",
    null,
    1777000000,
  ])("rejects %j", (text) => {
    expect(parseFestivalDateTime(text)).toBeNull();
  });

  it("rejects a Pakistan wall-clock time that did not exist (2008 daylight saving gap)", () => {
    expect(parseFestivalDateTime("2008-06-01T00:30")).toBeNull();
  });

  it("formats epoch minutes back to Pakistan time", () => {
    for (const text of ["2027-05-01T09:00", "2027-12-31T23:59", "2028-02-29T00:00", "2027-05-22T23:59"]) {
      expect(formatFestivalMinute(parseFestivalDateTime(text))).toBe(text);
    }
  });

  it("gives the same result whatever the server's own time zone is", () => {
    // Luxon reads the zone on each call; process.env.TZ changes Node's local zone.
    const original = process.env.TZ;
    try {
      const results = ["UTC", "America/New_York", "Pacific/Kiritimati", "Asia/Karachi"].map((zone) => {
        process.env.TZ = zone;
        return [
          parseFestivalDateTime("2027-05-01T09:00"),
          formatFestivalMinute(utcMinute(2027, 4, 1, 4, 0)),
          festivalDays("2027-12-31").join(),
        ];
      });
      for (const result of results) expect(result).toEqual(results[0]);
    } finally {
      if (original === undefined) delete process.env.TZ;
      else process.env.TZ = original;
    }
  });
});

describe("first-date midnight boundary", () => {
  it("is 00:00 Pakistan time on the first festival date", () => {
    expect(firstDateMidnightMinute("2027-05-20")).toBe(parseFestivalDateTime("2027-05-20T00:00"));
    expect(formatFestivalMinute(firstDateMidnightMinute("2028-01-01"))).toBe("2028-01-01T00:00");
  });
});
