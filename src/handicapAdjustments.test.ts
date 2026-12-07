import { describe, expect, it } from "vitest";
import {
  caughtEveryPriorSteer,
  defaultCompetitionSettings,
  handicapAdjustmentCredit,
  handicapAdjustmentRound,
  handicapTimeAdjustment,
  officialRunTime,
} from "./competition";
import type { ArenaEvent, Contestant, Team } from "./types";

const event = (overrides: Partial<ArenaEvent> = {}): ArenaEvent => ({
  ...defaultCompetitionSettings,
  id: "competition-1",
  parentEventId: "meet-1",
  name: "#10.5 Roping",
  date: "2026-08-05",
  startTime: "18:00",
  location: "Destiny Arena",
  status: "Upcoming",
  entryFee: 50,
  competitionType: "pick-and-draw",
  handicapTotal: 10.5,
  rounds: 3,
  handicapAdjustmentsEnabled: true,
  ...overrides,
});

const ropers = (header: number, heeler: number): Contestant[] => [
  { id: "header", name: "Ada Header", role: "Header", headerHandicap: header, heelerHandicap: 0, photo: "", phone: "", email: "", hometown: "", horses: [] },
  { id: "heeler", name: "Bo Heeler", role: "Heeler", headerHandicap: 0, heelerHandicap: heeler, photo: "", phone: "", email: "", hometown: "", horses: [] },
];

const run = (overrides: Partial<Team> = {}): Team => ({
  id: `team-${overrides.round ?? 1}`,
  eventId: "competition-1",
  headerId: "header",
  heelerId: "heeler",
  drawPosition: 1,
  status: "complete",
  rawTime: 10,
  penalties: 0,
  notes: "",
  round: 1,
  checkedIn: true,
  scratched: false,
  generated: false,
  points: 1,
  paid: true,
  ...overrides,
});

describe("Handicap Adjustments", () => {
  it("credits 0.5 seconds per 0.5 handicap under the cap and never adds time", () => {
    const roping = event();
    expect(handicapAdjustmentCredit(roping, run(), ropers(4, 4.5))).toBe(2);
    expect(handicapAdjustmentCredit(roping, run(), ropers(5, 5.5))).toBe(0);
    expect(handicapAdjustmentCredit(roping, run(), ropers(6, 5.5))).toBe(0);
    expect(handicapAdjustmentCredit(roping, run(), ropers(5, 5.25))).toBe(0);
    expect(handicapAdjustmentCredit(roping, run(), ropers(4, 5.25))).toBe(1);
  });

  it("applies only on the last round before the short round", () => {
    const roping = event({ rounds: 3 });
    const team = ropers(4, 4.5);
    expect(handicapAdjustmentRound(roping)).toBe(2);
    const history = [run({ round: 1 }), run({ round: 2 }), run({ round: 3 })];
    expect(handicapTimeAdjustment(roping, history[0], team, history)).toBe(0);
    expect(handicapTimeAdjustment(roping, history[1], team, history)).toBe(2);
    expect(handicapTimeAdjustment(roping, history[2], team, history)).toBe(0);
    expect(officialRunTime(roping, history[1], team, history)).toBe(8);
    expect(officialRunTime(roping, history[0], team, history)).toBe(10);
  });

  it("gives nothing to a team that missed a steer in an earlier round", () => {
    const roping = event({ rounds: 3 });
    const team = ropers(4, 4.5);
    const history = [
      run({ round: 1, status: "no-time", rawTime: null, noTimeReason: "heeler" }),
      run({ round: 2 }),
    ];
    expect(caughtEveryPriorSteer(history[1], history)).toBe(false);
    expect(handicapTimeAdjustment(roping, history[1], team, history)).toBe(0);
    expect(officialRunTime(roping, history[1], team, history)).toBe(10);
  });

  it("does not confuse a rider's other entries with this team", () => {
    const roping = event({ rounds: 3 });
    const team = ropers(4, 4.5);
    const history = [
      run({ id: "other-r1", round: 1, headerEntryNumber: 2, status: "no-time", rawTime: null }),
      run({ id: "this-r1", round: 1 }),
      run({ id: "this-r2", round: 2 }),
    ];
    expect(handicapTimeAdjustment(roping, history[2], team, history)).toBe(2);
    expect(
      handicapTimeAdjustment(roping, run({ round: 2, headerEntryNumber: 2 }), team, history),
    ).toBe(0);
  });

  it("assumes the credit when no run history is supplied", () => {
    const roping = event({ rounds: 2 });
    expect(handicapAdjustmentRound(roping)).toBe(1);
    expect(handicapTimeAdjustment(roping, run({ round: 1 }), ropers(4, 4.5))).toBe(2);
    expect(handicapTimeAdjustment(roping, run({ round: 2 }), ropers(4, 4.5))).toBe(0);
  });

  it("is off when disabled or when the roping has a single round", () => {
    const team = ropers(4, 4.5);
    expect(handicapTimeAdjustment(event({ handicapAdjustmentsEnabled: false }), run({ round: 2 }), team)).toBe(0);
    expect(handicapTimeAdjustment(event({ rounds: 1 }), run({ round: 1 }), team)).toBe(0);
    expect(handicapTimeAdjustment(event({ handicapAdjustmentsEnabled: undefined }), run({ round: 2 }), team)).toBe(0);
  });
});
