import { describe, expect, it } from "vitest";

import {
  clampReservedRuns,
  reservedHeaderRuns,
  reservedRunChoices,
  reservedRunLimit,
  reservedRunMinimum,
} from "./reservedRuns";

describe("reserved run limits", () => {
  it("follows the event's maximum runs setting", () => {
    const rookie = { competitionType: "draw-pot", entriesAllowed: 10 };
    expect(reservedRunLimit(rookie)).toBe(10);
    expect(reservedRunMinimum(rookie)).toBe(2);
    expect(reservedRunChoices(rookie)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(clampReservedRuns(12, rookie)).toBe(10);
    expect(clampReservedRuns(1, rookie)).toBe(2);
    expect(clampReservedRuns(0, rookie)).toBe(0);
  });

  it("caps at twelve when the event allows more or is unset", () => {
    expect(reservedRunLimit({ competitionType: "slide", entriesAllowed: 40 })).toBe(12);
    expect(reservedRunLimit({ competitionType: "slide" })).toBe(12);
  });

  it("prefers a backend-provided maxRuns", () => {
    expect(reservedRunLimit({ competitionType: "slide", maxRuns: 6 })).toBe(6);
  });

  it("allows one run per side in a round robin", () => {
    const robin = { competitionType: "round-robin", entriesAllowed: 10 };
    expect(reservedRunLimit(robin)).toBe(1);
    expect(reservedRunMinimum(robin)).toBe(1);
    expect(reservedRunChoices(robin)).toEqual([1]);
    expect(clampReservedRuns(5, robin)).toBe(1);
    expect(reservedHeaderRuns({ position: "Header", headerRuns: 1 })).toBe(1);
  });
});
