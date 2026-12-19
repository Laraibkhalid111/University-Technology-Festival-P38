import { describe, expect, it } from "vitest";
import { displayAverages, rankTeams, scoreDisplay, scoreNumerator, validScore } from "../../services/scoring.js";

const make = (teamName, sequence, design, execution, impact) => ({ teamName, sequence, sums: { design, execution, impact } });

describe("P38 exact ranking", () => {
  it("R01 applies all specified weights, exact averages, and minimum/maximum scores", () => {
    const rows = rankTeams([make("Max", 3, 300, 300, 300), make("Example", 2, 270, 240, 210), make("Min", 1, 0, 0, 0)]);
    expect(rows.map(row => [row.rank, row.score])).toEqual([[1, "100.00"], [2, "81.00"], [3, "0.00"]]);
    expect([scoreNumerator(make("D", 0, 300, 0, 0).sums), scoreNumerator(make("E", 0, 0, 300, 0).sums),
      scoreNumerator(make("I", 0, 0, 0, 300).sums)]).toEqual([13500, 6000, 10500]);
    expect(displayAverages({ design: 271, execution: 241, impact: 209 })).toEqual({
      design: "90.33", execution: "80.33", impact: "69.67",
    });
    expect([0, 100, -1, 101, 8.5, "23", null].map(validScore)).toEqual([true, true, false, false, false, false, false]);
  });

  it("R02 uses exact half-up display, never rounds intermediate averages, and compares the closest valid totals", () => {
    expect(scoreDisplay(201, 2)).toBe("1.01");
    expect(scoreDisplay(2009, 20)).toBe("1.00");
    expect(scoreDisplay(2011, 20)).toBe("1.01");
    const rows = rankTeams([make("A", 1, 100, 100, 100), make("B", 2, 101, 98, 100)]);
    expect(rows.map(row => row.teamName)).toEqual(["B", "A"]);
    expect(scoreNumerator(rows[0].sums) - scoreNumerator(rows[1].sums)).toBe(5);
    expect(rows.map(row => row.score)).toEqual(["33.35", "33.33"]);
    // With these integer inputs, distinct totals differ by >= 5/300 > 0.01.
    expect(5 / 300).toBeGreaterThan(0.01);
  });

  it("R03 applies execution then original sequence for ties without using team names", () => {
    const rows = rankTeams([make("AAA", 10, 200, 180, 100), make("CCC", 30, 200, 187, 96), make("ZZZ", 20, 200, 187, 96)]);
    expect(rows.map(row => [row.teamName, row.rank])).toEqual([["ZZZ", 1], ["CCC", 2], ["AAA", 3]]);
    expect(new Set(rows.map(row => row.score)).size).toBe(1);
  });
});
