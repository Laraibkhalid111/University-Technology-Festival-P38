import { describe, expect, it } from "vitest";

import { findOverlapViolation } from "../../utils/overlap.js";
import { countByState, eventState } from "../../utils/state.js";

const w = (code, openingMinute, closingMinute) => ({ code, openingMinute, closingMinute });

describe("workshop window sweep (at most two open at once)", () => {
  it("allows two simultaneous windows and rejects a third", () => {
    expect(findOverlapViolation([w("A", 0, 100), w("B", 10, 90)])).toBeNull();
    expect(findOverlapViolation([w("A", 0, 100), w("B", 10, 90), w("C", 50, 60)])).toEqual({ minute: 50, codes: ["A", "B", "C"] });
  });

  it("treats windows meeting exactly at a closing time as not overlapping", () => {
    expect(findOverlapViolation([w("A", 0, 60), w("B", 0, 60), w("C", 60, 120)])).toBeNull();
    // Closing at 60 and opening at 60 processed in either input order.
    expect(findOverlapViolation([w("C", 60, 120), w("B", 0, 60), w("A", 0, 60)])).toBeNull();
  });

  it("rejects a window overlapping by one minute", () => {
    expect(findOverlapViolation([w("A", 0, 61), w("B", 0, 61), w("C", 60, 120)])).toEqual({ minute: 60, codes: ["A", "B", "C"] });
  });

  it("accepts a long window over two windows that never meet each other", () => {
    // Pairwise counting would see Z intersecting X and Y and wrongly reject.
    expect(findOverlapViolation([w("X", 10, 20), w("Y", 30, 40), w("Z", 0, 50)])).toBeNull();
    expect(findOverlapViolation([w("X", 10, 20), w("Y", 30, 40), w("Z", 0, 50), w("Q", 15, 35)])).not.toBeNull();
  });

  it("finds conflicts anywhere on the calendar, including far in the future", () => {
    const far = 30_000_000;
    expect(findOverlapViolation([w("A", 0, 10), w("B", far, far + 60), w("C", far + 30, far + 90), w("D", far + 59, far + 61)])).toEqual({
      minute: far + 59,
      codes: ["B", "C", "D"],
    });
  });

  it("allows nothing beyond the limit with identical windows", () => {
    expect(findOverlapViolation([w("A", 5, 6), w("B", 5, 6)])).toBeNull();
    expect(findOverlapViolation([w("A", 5, 6), w("B", 5, 6), w("C", 5, 6)])).not.toBeNull();
  });
});

describe("event state from the stored clock", () => {
  const event = { published: true, openingMinute: 100, closingMinute: 200 };
  it.each([
    [99, "Upcoming"],
    [100, "Open"],
    [199, "Open"],
    [200, "Closed"],
    [10_000, "Closed"],
  ])("at minute %i the published event is %s", (clock, state) => {
    expect(eventState(event, clock)).toBe(state);
  });

  it("an unpublished event is always Draft", () => {
    expect(eventState({ ...event, published: false }, 150)).toBe("Draft");
  });

  it("counts every state including zeros", () => {
    const events = [event, { ...event, published: false }, { ...event, openingMinute: 300, closingMinute: 400 }];
    expect(countByState(events, 150)).toEqual({ Draft: 1, Upcoming: 1, Open: 1, Closed: 0, total: 3 });
    expect(countByState([], 150)).toEqual({ Draft: 0, Upcoming: 0, Open: 0, Closed: 0, total: 0 });
  });
});
