import type {
  ArenaEvent,
  CompetitionType,
  Contestant,
  EventRegistration,
  PickDrawRole,
  Team,
} from "./types";

export const competitionTypes: {
  id: CompetitionType;
  name: string;
  setupTime: string;
  description: string;
  features: string[];
}[] = [
  {
    id: "draw-pot",
    name: "Draw Pot",
    setupTime: "5-10 min",
    description: "Headers and heelers enter individually, then partners are assigned at random.",
    features: ["Random partners", "Multiple entries", "Scratch and redraw"],
  },
  {
    id: "pick-only",
    name: "Pick Only",
    setupTime: "3-5 min",
    description: "Contestants enter as complete teams and keep the same partner throughout.",
    features: ["Fixed teams", "Duplicate prevention", "Team check-in"],
  },
  {
    id: "pick-and-draw",
    name: "Pick and Draw",
    setupTime: "8-12 min",
    description: "Each chosen team receives an additional randomly assigned partner.",
    features: ["Chosen partners", "Configurable draw role", "Scratch replacement"],
  },
  {
    id: "round-robin",
    name: "Round Robin",
    setupTime: "10-15 min",
    description: "Automatically rotate eligible contestants through every unique matchup.",
    features: ["Full rotation", "Cumulative points", "Automatic schedule"],
  },
  {
    id: "slide",
    name: "Slide",
    setupTime: "3-5 min",
    description:
      "Fixed teams receive a handicap-based time adjustment in Round 1 only.",
    features: ["Fixed teams", "Slide adjustment in Round 1", "Four-second cap"],
  },
];

export const competitionName = (type: CompetitionType) =>
  competitionTypes.find((item) => item.id === type)?.name ?? "Competition";

export const minimumDrawEntries = (
  event: Pick<ArenaEvent, "minDrawsAllowed">,
) => Math.max(1, Number(event.minDrawsAllowed ?? 0));

export function reconcilePickDrawRegistrations(
  registrations: EventRegistration[],
  _teams: Team[],
  events: ArenaEvent[],
) {
  const pickAndDrawIds = new Set(
    events
      .filter((event) => event.competitionType === "pick-and-draw")
      .map((event) => event.id),
  );
  return registrations.filter(
    (registration) =>
      !registration.sourceTeamId ||
      !pickAndDrawIds.has(registration.eventId),
  );
}

export const defaultCompetitionSettings = {
  competitionType: "pick-only" as CompetitionType,
  pickDrawRole: "both" as PickDrawRole,
  registrationOpen: true,
  drawLocked: false,
  resultsPublished: false,
  entriesAllowed: 1,
  minDrawsAllowed: 0,
  allowRepeatPartners: false,
  allowSamePartnerDrawAndPick: false,
  handicapTotal: 20,
  slideNumber: 10,
  slideRulesEnabled: false,
  maxContestantHandicap: 10,
  timeLimit: 30,
  rounds: 1,
  shortGoTeams: 0,
  progressiveAfterRound: 0,
  addedMoney: 0,
  incentivePayouts: false,
  incentiveHandicapTotal: 7,
  incentiveTeams: 1,
  incentiveAmountPerTeam: 0,
  officeCharge: 0,
  stockCharge: 0,
  producerFeePercent: 0,
  payoutPercentages: [50, 30, 20],
  drawHistory: [],
};

export interface PayoutFormulaTier {
  minTeams: number;
  maxTeams: number | null;
  payoutPercent: number;
  percentages: number[];
}

// Standard payoff chart: the paying-team count sets both the share of the
// pot that is paid out and how the payout splits across places.
export const PAYOUT_FORMULA_TIERS: PayoutFormulaTier[] = [
  { minTeams: 1, maxTeams: 49, payoutPercent: 40, percentages: [60, 40] },
  { minTeams: 50, maxTeams: 99, payoutPercent: 50, percentages: [50, 30, 20] },
  { minTeams: 100, maxTeams: 124, payoutPercent: 55, percentages: [40, 30, 20, 10] },
  { minTeams: 125, maxTeams: 149, payoutPercent: 60, percentages: [33, 26, 20, 14, 7] },
  { minTeams: 150, maxTeams: 199, payoutPercent: 65, percentages: [30, 24, 18, 12, 9, 7] },
  { minTeams: 200, maxTeams: 249, payoutPercent: 70, percentages: [25, 20, 15, 12, 10, 8, 6, 4] },
  { minTeams: 250, maxTeams: null, payoutPercent: 75, percentages: [20, 16, 14, 10, 9, 8, 7, 6, 5, 4] },
];

export function payoutFormulaTier(payingTeams: number): PayoutFormulaTier {
  return (
    [...PAYOUT_FORMULA_TIERS]
      .reverse()
      .find((tier) => payingTeams >= tier.minTeams) ?? PAYOUT_FORMULA_TIERS[0]
  );
}

export function eventPayoutPercentages(
  event: ArenaEvent | undefined,
  payingTeams: number,
) {
  if (!event) return [50, 30, 20];
  if (event.payoutMode === "formula") {
    return payoutFormulaTier(payingTeams).percentages;
  }
  return event.payoutPercentages ?? [50, 30, 20];
}

// Slide rules apply to Slide competitions and to Round Robins that opt in.
export const slideRulesActive = (
  event: Pick<ArenaEvent, "competitionType" | "slideRulesEnabled">,
) =>
  event.competitionType === "slide" ||
  (event.competitionType === "round-robin" &&
    event.slideRulesEnabled === true);

// Broadcast-style roping label, e.g. "#9 Slide Round Robin" or "#10 Draw Pot".
export function ropingFormatLabel(
  event: Pick<
    ArenaEvent,
    "competitionType" | "slideRulesEnabled" | "slideNumber" | "handicapTotal"
  >,
) {
  const slide = slideRulesActive(event);
  const number = slide
    ? Number(event.slideNumber ?? 10)
    : Number(event.handicapTotal ?? 0);
  const parts = [
    number > 0 ? `#${number}` : "",
    slide ? "Slide" : "",
    event.competitionType === "slide" ? "" : competitionName(event.competitionType),
  ];
  return parts.filter(Boolean).join(" ");
}

export function slideTimeAdjustment(
  event: Pick<
    ArenaEvent,
    "competitionType" | "slideNumber" | "slideRulesEnabled"
  >,
  team: Pick<Team, "round" | "headerId" | "heelerId">,
  contestants: Contestant[],
) {
  // Slide adjustments apply to Round 1 only; later rounds (and the short
  // round) are run straight up, for both Slide and Round Robin formats.
  if (!slideRulesActive(event)) return 0;
  if (team.round !== 1) return 0;
  const difference =
    teamHandicapTotal(team.headerId, team.heelerId, contestants) -
    Number(event.slideNumber ?? 10);
  return Math.max(-4, Math.min(4, Math.round(difference * 2) / 2));
}

export function officialRunTime(
  event: Pick<
    ArenaEvent,
    | "competitionType"
    | "slideNumber"
    | "slideRulesEnabled"
    | "handicapAdjustmentsEnabled"
    | "handicapTotal"
    | "rounds"
  >,
  team: Pick<
    Team,
    | "round"
    | "headerId"
    | "heelerId"
    | "rawTime"
    | "penalties"
    | "eventId"
    | "headerEntryNumber"
    | "heelerEntryNumber"
  >,
  contestants: Contestant[],
  runs?: HandicapAdjustmentRun[],
) {
  if (team.rawTime === null) return null;
  return (
    team.rawTime +
    team.penalties +
    slideTimeAdjustment(event, team, contestants) -
    handicapTimeAdjustment(event, team, contestants, runs)
  );
}

// Handicap Adjustments: a deduction-only time credit on the last round
// before the short round. A team under the roping's handicap cap gets 0.5s
// off per 0.5 handicap point, provided it caught every steer in the rounds
// leading up to the short round. Entry teams above the cap can't enter, so
// this never adds time.
export const handicapAdjustmentsActive = (
  event: Pick<ArenaEvent, "handicapAdjustmentsEnabled" | "rounds">,
) => event.handicapAdjustmentsEnabled === true && Number(event.rounds) > 1;

export const handicapAdjustmentRound = (event: Pick<ArenaEvent, "rounds">) =>
  Math.max(1, Number(event.rounds) - 1);

export type HandicapAdjustmentRun = Pick<
  Team,
  | "eventId"
  | "headerId"
  | "heelerId"
  | "headerEntryNumber"
  | "heelerEntryNumber"
  | "round"
  | "status"
  | "rawTime"
  | "scratched"
>;

const sameEntry = (
  left: Pick<Team, "eventId" | "headerId" | "heelerId" | "headerEntryNumber" | "heelerEntryNumber">,
  right: Pick<Team, "eventId" | "headerId" | "heelerId" | "headerEntryNumber" | "heelerEntryNumber">,
) =>
  left.eventId === right.eventId &&
  left.headerId === right.headerId &&
  left.heelerId === right.heelerId &&
  (left.headerEntryNumber ?? 1) === (right.headerEntryNumber ?? 1) &&
  (left.heelerEntryNumber ?? 1) === (right.heelerEntryNumber ?? 1);

// Seconds the team is credited under the cap (always >= 0), regardless of
// round or catches. Used for the Run Desk read-out.
export function handicapAdjustmentCredit(
  event: Pick<ArenaEvent, "handicapTotal">,
  team: Pick<Team, "headerId" | "heelerId">,
  contestants: Contestant[],
) {
  const under =
    Number(event.handicapTotal ?? 0) -
    teamHandicapTotal(team.headerId, team.heelerId, contestants);
  if (!Number.isFinite(under) || under <= 0) return 0;
  return Math.floor(under * 2) / 2;
}

// Whether the team caught every steer in the rounds before `round`. When no
// run history is supplied the credit is assumed earned.
export function caughtEveryPriorSteer(
  team: Pick<Team, "eventId" | "headerId" | "heelerId" | "headerEntryNumber" | "heelerEntryNumber" | "round">,
  runs?: HandicapAdjustmentRun[],
) {
  if (!runs) return true;
  for (let round = 1; round < team.round; round += 1) {
    const run = runs.find(
      (candidate) =>
        candidate.round === round &&
        !candidate.scratched &&
        sameEntry(candidate, team),
    );
    if (!run || run.status !== "complete" || run.rawTime === null) return false;
  }
  return true;
}

export function handicapTimeAdjustment(
  event: Pick<
    ArenaEvent,
    "handicapAdjustmentsEnabled" | "handicapTotal" | "rounds"
  >,
  team: Pick<
    Team,
    | "round"
    | "headerId"
    | "heelerId"
    | "eventId"
    | "headerEntryNumber"
    | "heelerEntryNumber"
  >,
  contestants: Contestant[],
  runs?: HandicapAdjustmentRun[],
) {
  if (!handicapAdjustmentsActive(event)) return 0;
  if (team.round !== handicapAdjustmentRound(event)) return 0;
  if (!caughtEveryPriorSteer(team, runs)) return 0;
  return handicapAdjustmentCredit(event, team, contestants);
}

const shuffle = <T,>(items: T[]) =>
  items
    .map((item) => ({ item, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);

const pairKey = (headerId: string, heelerId: string) => `${headerId}|${heelerId}`;

// Expands a side's entry pool to `count` slots. Extra slots become free runs
// spread as evenly as possible across distinct riders: no rider receives a
// second free run until every rider on that side has one.
const expandPoolWithFreeRuns = <T extends { contestantId: string }>(
  pool: T[],
  count: number,
): (T & { freeRun: boolean })[] => {
  const base = shuffle(pool).map((entry) => ({ ...entry, freeRun: false }));
  const extra = count - base.length;
  if (extra <= 0) return base;
  const entriesByContestant = new Map<string, typeof base>();
  base.forEach((entry) => {
    const list = entriesByContestant.get(entry.contestantId) ?? [];
    list.push(entry);
    entriesByContestant.set(entry.contestantId, list);
  });
  const contestantOrder = shuffle([...entriesByContestant.keys()]);
  const freeRuns = Array.from({ length: extra }, (_, index) => {
    const contestantId = contestantOrder[index % contestantOrder.length];
    const entries = entriesByContestant.get(contestantId)!;
    const source =
      entries[Math.floor(index / contestantOrder.length) % entries.length];
    return { ...source, freeRun: true };
  });
  return [...base, ...freeRuns];
};

function spacingQuality(teams: Team[]) {
  const lastRiderPosition = new Map<string, number>();
  const lastPairPosition = new Map<string, number>();
  let minimumGap = teams.length + 1;
  let totalGap = 0;
  let repeatCount = 0;
  teams.forEach((team, index) => {
    const position = index + 1;
    [team.headerId, team.heelerId].forEach((contestantId) => {
      const previous = lastRiderPosition.get(contestantId);
      if (previous !== undefined) {
        const gap = position - previous;
        minimumGap = Math.min(minimumGap, gap);
        totalGap += gap;
        repeatCount += 1;
      }
      lastRiderPosition.set(contestantId, position);
    });
    const key = pairKey(team.headerId, team.heelerId);
    const previousPair = lastPairPosition.get(key);
    if (previousPair !== undefined) {
      const gap = position - previousPair;
      minimumGap = Math.min(minimumGap, gap);
      totalGap += gap * 2;
      repeatCount += 1;
    }
    lastPairPosition.set(key, position);
  });
  return {
    minimumGap: repeatCount ? minimumGap : teams.length + 1,
    totalGap,
  };
}

export function spaceDrawTeamsApart(teams: Team[]) {
  if (teams.length < 3) {
    return teams.map((team, index) => ({ ...team, drawPosition: index + 1 }));
  }
  let bestOrder = teams;
  let bestQuality = spacingQuality(teams);
  const attempts = Math.min(100, Math.max(20, teams.length * 2));
  const considerOrder = (order: Team[]) => {
    const quality = spacingQuality(order);
    if (
      quality.minimumGap > bestQuality.minimumGap ||
      (quality.minimumGap === bestQuality.minimumGap &&
        quality.totalGap > bestQuality.totalGap)
    ) {
      bestOrder = [...order];
      bestQuality = quality;
    }
  };

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const remaining = shuffle(teams);
    considerOrder(remaining);
    const ordered: Team[] = [];
    const lastRiderPosition = new Map<string, number>();
    const lastPairPosition = new Map<string, number>();

    while (remaining.length) {
      const position = ordered.length + 1;
      let bestCandidateIndex = 0;
      let bestCandidateScore = Number.NEGATIVE_INFINITY;
      remaining.forEach((team, candidateIndex) => {
        const riderDistances = [team.headerId, team.heelerId]
          .map((contestantId) => lastRiderPosition.get(contestantId))
          .filter((previous): previous is number => previous !== undefined)
          .map((previous) => position - previous);
        const previousPair = lastPairPosition.get(
          pairKey(team.headerId, team.heelerId),
        );
        const riderGap = riderDistances.length
          ? Math.min(...riderDistances)
          : teams.length + 1;
        const pairGap =
          previousPair === undefined
            ? teams.length + 1
            : position - previousPair;
        const score =
          Math.min(riderGap, pairGap) * 10000 +
          pairGap * 100 +
          riderGap +
          Math.random();
        if (score > bestCandidateScore) {
          bestCandidateScore = score;
          bestCandidateIndex = candidateIndex;
        }
      });
      const [selected] = remaining.splice(bestCandidateIndex, 1);
      ordered.push(selected);
      lastRiderPosition.set(selected.headerId, position);
      lastRiderPosition.set(selected.heelerId, position);
      lastPairPosition.set(
        pairKey(selected.headerId, selected.heelerId),
        position,
      );
    }

    considerOrder(ordered);
  }

  if (teams.length <= 8) {
    const permute = (prefix: Team[], remaining: Team[]) => {
      if (!remaining.length) {
        considerOrder(prefix);
        return;
      }
      remaining.forEach((team, index) => {
        permute(
          [...prefix, team],
          [...remaining.slice(0, index), ...remaining.slice(index + 1)],
        );
      });
    };
    permute([], teams);
  }

  return bestOrder.map((team, index) => ({
    ...team,
    drawPosition: index + 1,
  }));
}

export function teamHandicapTotal(
  headerId: string,
  heelerId: string,
  contestants: Contestant[],
) {
  const header = contestants.find((contestant) => contestant.id === headerId);
  const heeler = contestants.find((contestant) => contestant.id === heelerId);
  return (header?.headerHandicap ?? 0) + (heeler?.heelerHandicap ?? 0);
}

export function repeatPairingBlockMessage(
  event: Pick<ArenaEvent, "allowRepeatPartners" | "allowSamePartnerDrawAndPick">,
  existingPairTeams: Pick<Team, "generated">[],
  newTeamGenerated: boolean,
): string {
  if (!existingPairTeams.length || event.allowRepeatPartners) return "";
  if (event.allowSamePartnerDrawAndPick) {
    if (existingPairTeams.length > 1) {
      return "That partnership already has both of its runs (one draw and one pick).";
    }
    const existingGenerated = Boolean(existingPairTeams[0].generated);
    if (existingGenerated !== newTeamGenerated) return "";
    return existingGenerated
      ? "That partnership already has its draw run. The second run must be a picked team."
      : "That partnership already has a picked run. The second run must come from the draw.";
  }
  return "That header and heeler are already entered as a team.";
}

export function contestantEligibleForRole(
  event: ArenaEvent,
  contestant: Contestant | undefined,
  role: EventRegistration["role"],
) {
  if (!contestant) return false;
  const canRope =
    contestant.role === "Both" || contestant.role === role;
  const handicap =
    role === "Header"
      ? contestant.headerHandicap
      : contestant.heelerHandicap;
  return canRope && handicap <= (event.maxContestantHandicap ?? 10);
}

function eligiblePair(
  event: ArenaEvent,
  headerId: string,
  heelerId: string,
  contestants: Contestant[],
) {
  const header = contestants.find((contestant) => contestant.id === headerId);
  const heeler = contestants.find((contestant) => contestant.id === heelerId);
  return (
    headerId !== heelerId &&
    contestantEligibleForRole(event, header, "Header") &&
    contestantEligibleForRole(event, heeler, "Heeler") &&
    teamHandicapTotal(headerId, heelerId, contestants) <= event.handicapTotal
  );
}

const newTeam = (
  eventId: string,
  headerId: string,
  heelerId: string,
  drawPosition: number,
  round = 1,
  headerEntryNumber = 1,
  heelerEntryNumber = 1,
  headerFreeRun = false,
  heelerFreeRun = false,
  headerHorseName?: string,
  heelerHorseName?: string,
): Team => ({
  id: `team-${Date.now()}-${drawPosition}-${Math.random().toString(36).slice(2, 6)}`,
  eventId,
  headerId,
  heelerId,
  drawPosition,
  status: "ready",
  rawTime: null,
  penalties: 0,
  notes: "",
  round,
  checkedIn: false,
  scratched: false,
  generated: true,
  points: 0,
  headerEntryNumber,
  heelerEntryNumber,
  headerFreeRun,
  heelerFreeRun,
  headerHorseName,
  heelerHorseName,
  paid: true,
});

function drawPotTeams(
  event: ArenaEvent,
  registrations: EventRegistration[],
  contestants: Contestant[],
) {
  const active = registrations.filter(
    (entry) =>
      entry.eventId === event.id &&
      entry.status === "entered" &&
      entryClearedForDraw(entry),
  );
  const headerEntries =
    active
      .filter((entry) => entry.role === "Header")
      .flatMap((entry) =>
        Array.from({ length: entry.entries }, (_, index) => ({
          contestantId: entry.contestantId,
          entryNumber: index + 1,
          horseName: entry.horseName,
        })),
      );
  const heelerEntries =
    active
      .filter((entry) => entry.role === "Heeler")
      .flatMap((entry) =>
        Array.from({ length: entry.entries }, (_, index) => ({
          contestantId: entry.contestantId,
          entryNumber: index + 1,
          horseName: entry.horseName,
        })),
      );
  if (!headerEntries.length || !heelerEntries.length) return [];

  const used = new Set<string>();
  const teams: Team[] = [];
  type DrawPair = {
    header: (typeof headerEntries)[number] & { freeRun: boolean };
    heeler: (typeof heelerEntries)[number] & { freeRun: boolean };
  };

  for (let roundIndex = 0; roundIndex < 1; roundIndex += 1) {
    const count = Math.max(headerEntries.length, heelerEntries.length);
    let completedPairs: DrawPair[] | null = null;
    let bestPairs: DrawPair[] = [];

    for (let attempt = 0; attempt < 100 && !completedPairs; attempt += 1) {
      const headers = shuffle(expandPoolWithFreeRuns(headerEntries, count));
      const heelers = shuffle(expandPoolWithFreeRuns(heelerEntries, count));
      const roundUsed = new Set(used);
      const pairs: DrawPair[] = [];
      let failed = false;

      for (let index = 0; index < count; index += 1) {
        const header = headers[index];
        let heelerIndex = heelers.findIndex(
          (heeler, candidateIndex) =>
            candidateIndex >= index &&
            eligiblePair(event, header.contestantId, heeler.contestantId, contestants) &&
            !roundUsed.has(pairKey(header.contestantId, heeler.contestantId)),
        );
        if (heelerIndex < 0 && event.allowRepeatPartners) {
          heelerIndex = heelers.findIndex(
            (heeler, candidateIndex) =>
              candidateIndex >= index &&
              eligiblePair(event, header.contestantId, heeler.contestantId, contestants),
          );
        }
        if (heelerIndex < 0) {
          failed = true;
          break;
        }
        [heelers[index], heelers[heelerIndex]] = [heelers[heelerIndex], heelers[index]];
        const heeler = heelers[index];
        roundUsed.add(pairKey(header.contestantId, heeler.contestantId));
        pairs.push({ header, heeler });
      }

      if (pairs.length > bestPairs.length) bestPairs = pairs;
      if (!failed) completedPairs = pairs;
    }

    const selectedPairs = completedPairs ?? bestPairs;
    if (!selectedPairs.length) continue;
    selectedPairs.forEach(({ header, heeler }) => {
      used.add(pairKey(header.contestantId, heeler.contestantId));
      teams.push(newTeam(
        event.id,
        header.contestantId,
        heeler.contestantId,
        teams.length + 1,
        roundIndex + 1,
        header.entryNumber,
        heeler.entryNumber,
        header.freeRun,
        heeler.freeRun,
        header.horseName,
        heeler.horseName,
      ));
    });
    }
  return spaceDrawTeamsApart(teams);
}

type DrawSlot = {
  contestantId: string;
  entryNumber: number;
  horseName?: string;
  freeRun: boolean;
};

const drawSlotsFor = (
  registrations: EventRegistration[],
  role: EventRegistration["role"],
) =>
  registrations
    .filter((entry) => entry.role === role)
    .flatMap((entry) =>
      Array.from({ length: entry.entries }, (_, index) => ({
        contestantId: entry.contestantId,
        entryNumber: index + 1,
        horseName: entry.horseName,
      })),
    );

// Pairs two equal-sized slot pools, retrying with fresh shuffles until every
// slot finds an eligible partner that has not already been drawn together.
function pairDrawSlots(
  event: ArenaEvent,
  headerSlots: DrawSlot[],
  heelerSlots: DrawSlot[],
  contestants: Contestant[],
  used: Set<string>,
  attempts = 100,
) {
  const count = Math.min(headerSlots.length, heelerSlots.length);
  let best: { header: DrawSlot; heeler: DrawSlot }[] = [];
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const headers = shuffle(headerSlots);
    const heelers = shuffle(heelerSlots);
    const attemptUsed = new Set(used);
    const pairs: { header: DrawSlot; heeler: DrawSlot }[] = [];
    for (let index = 0; index < count; index += 1) {
      const header = headers[index];
      let heelerIndex = heelers.findIndex(
        (heeler, candidate) =>
          candidate >= index &&
          eligiblePair(event, header.contestantId, heeler.contestantId, contestants) &&
          !attemptUsed.has(pairKey(header.contestantId, heeler.contestantId)),
      );
      if (heelerIndex < 0 && event.allowRepeatPartners) {
        heelerIndex = heelers.findIndex(
          (heeler, candidate) =>
            candidate >= index &&
            eligiblePair(event, header.contestantId, heeler.contestantId, contestants),
        );
      }
      if (heelerIndex < 0) break;
      [heelers[index], heelers[heelerIndex]] = [heelers[heelerIndex], heelers[index]];
      attemptUsed.add(pairKey(header.contestantId, heelers[index].contestantId));
      pairs.push({ header, heeler: heelers[index] });
    }
    if (pairs.length > best.length) best = pairs;
    if (pairs.length === count) return { pairs, complete: true };
  }
  return { pairs: best, complete: false };
}

// Deals each rider's slots into rotations, keeping a rider whole inside one
// rotation whenever it has room, and steering away from rotations flagged by
// `avoid` (used to keep a rider's heeling out of the rotation where they head).
function packSlotsIntoRotations(
  slots: DrawSlot[],
  capacities: number[],
  avoid: (contestantId: string, rotation: number) => boolean = () => false,
) {
  const byRider = new Map<string, DrawSlot[]>();
  slots.forEach((slot) => {
    const list = byRider.get(slot.contestantId) ?? [];
    list.push(slot);
    byRider.set(slot.contestantId, list);
  });
  const free = [...capacities];
  const buckets: DrawSlot[][] = capacities.map(() => []);
  // Riders with rotations to avoid are dealt first so they still have room in
  // an allowed rotation; within that, bigger entry counts go first.
  const avoided = (contestantId: string) =>
    capacities.reduce(
      (total, _, rotation) => total + (avoid(contestantId, rotation) ? 1 : 0),
      0,
    );
  const riders = shuffle([...byRider.entries()]).sort(
    (a, b) => avoided(b[0]) - avoided(a[0]) || b[1].length - a[1].length,
  );
  for (const [contestantId, riderSlots] of riders) {
    let remaining = [...riderSlots];
    while (remaining.length) {
      const candidates = free
        .map((space, rotation) => ({ space, rotation }))
        .filter((entry) => entry.space > 0);
      if (!candidates.length) break;
      const rank = (entry: { space: number; rotation: number }) =>
        (avoid(contestantId, entry.rotation) ? 0 : 4) +
        (entry.space >= remaining.length ? 2 : 0) +
        entry.space / (capacities[entry.rotation] + 1);
      const target = candidates.reduce((bestSoFar, entry) =>
        rank(entry) > rank(bestSoFar) ? entry : bestSoFar,
      );
      const take = Math.min(target.space, remaining.length);
      buckets[target.rotation].push(...remaining.slice(0, take));
      remaining = remaining.slice(take);
      free[target.rotation] -= take;
    }
  }
  return buckets;
}

/**
 * Draw-pot draw built rotation by rotation: riders are dealt into rotations
 * first (whole where possible, heading and heeling in different rotations),
 * then partners are drawn only inside each rotation. Teams come out numbered
 * so rotation 1 is 1..N, rotation 2 continues, and so on. Returns null when a
 * rotation cannot be completed under the pairing rules.
 */
export function drawPotTeamsByRotation(
  event: ArenaEvent,
  registrations: EventRegistration[],
  contestants: Contestant[],
  rotationSize: number,
): Team[] | null {
  const active = registrations.filter(
    (entry) =>
      entry.eventId === event.id &&
      entry.status === "entered" &&
      entryClearedForDraw(entry),
  );
  const headerEntries = drawSlotsFor(active, "Header");
  const heelerEntries = drawSlotsFor(active, "Heeler");
  if (!headerEntries.length || !heelerEntries.length) return [];
  const count = Math.max(headerEntries.length, heelerEntries.length);
  const size = Math.min(
    ROTATION_SIZE_MAX,
    Math.max(ROTATION_SIZE_MIN, Math.round(rotationSize)),
  );
  const rotations = Math.max(1, Math.ceil(count / size));
  const base = Math.floor(count / rotations);
  const capacities = Array.from(
    { length: rotations },
    (_, index) => base + (index < count % rotations ? 1 : 0),
  );

  for (let attempt = 0; attempt < 12; attempt += 1) {
    const headerSlots = expandPoolWithFreeRuns(headerEntries, count);
    const heelerSlots = expandPoolWithFreeRuns(heelerEntries, count);
    const headerBuckets = packSlotsIntoRotations(headerSlots, capacities);
    const heads = headerBuckets.map(
      (bucket) => new Set(bucket.map((slot) => slot.contestantId)),
    );
    const heelerBuckets = packSlotsIntoRotations(
      heelerSlots,
      capacities,
      (contestantId, rotation) => heads[rotation].has(contestantId),
    );
    const used = new Set<string>();
    const teams: Team[] = [];
    let complete = true;
    for (let rotation = 0; rotation < rotations; rotation += 1) {
      const result = pairDrawSlots(
        event,
        headerBuckets[rotation],
        heelerBuckets[rotation],
        contestants,
        used,
        60,
      );
      if (!result.complete) {
        complete = false;
        break;
      }
      const offset = teams.length;
      const rotationTeams = result.pairs.map(({ header, heeler }, index) => {
        used.add(pairKey(header.contestantId, heeler.contestantId));
        return newTeam(
          event.id,
          header.contestantId,
          heeler.contestantId,
          offset + index + 1,
          1,
          header.entryNumber,
          heeler.entryNumber,
          header.freeRun,
          heeler.freeRun,
          header.horseName,
          heeler.horseName,
        );
      });
      spaceDrawTeamsApart(rotationTeams).forEach((team) => {
        const drawPosition = teams.length + 1;
        teams.push({
          ...team,
          drawPosition,
          originalTeamNumber: drawPosition,
          rotation: rotation + 1,
        });
      });
    }
    if (complete) return teams;
  }
  return null;
}

export function teamEligibleForCompetition(
  event: ArenaEvent,
  team: Pick<Team, "headerId" | "heelerId">,
  contestants: Contestant[],
) {
  return eligiblePair(event, team.headerId, team.heelerId, contestants);
}

export const entryClearedForDraw = (
  entry: Pick<Team | EventRegistration, "paid" | "paymentMethod">,
) => entry.paid !== false || entry.paymentMethod === "tab";

export function contestantHasDrawRegistration(
  registrations: EventRegistration[],
  eventId: string,
  contestantId: string,
) {
  return registrations.some(
    (registration) =>
      registration.eventId === eventId &&
      registration.contestantId === contestantId &&
      !registration.sourceTeamId &&
      registration.status === "entered" &&
      registration.entries > 0,
  );
}

export function pickedTeamRidersMissingFromDraw(
  registrations: EventRegistration[],
  eventId: string,
  team: Pick<Team, "headerId" | "heelerId">,
) {
  return [team.headerId, team.heelerId].filter(
    (contestantId) =>
      !contestantHasDrawRegistration(registrations, eventId, contestantId),
  );
}

export function reorderDraftDrawTeams(
  teams: Team[],
  movingTeamId: string,
  targetTeamId: string,
) {
  const movingIndex = teams.findIndex((team) => team.id === movingTeamId);
  const targetIndex = teams.findIndex((team) => team.id === targetTeamId);
  if (
    movingIndex < 0 ||
    targetIndex < 0 ||
    movingIndex === targetIndex ||
    Boolean(teams[movingIndex].generated) !== Boolean(teams[targetIndex].generated)
  ) {
    return teams;
  }
  const reordered = [...teams];
  const [movingTeam] = reordered.splice(movingIndex, 1);
  reordered.splice(targetIndex, 0, movingTeam);
  return reordered.map((team, index) => ({
    ...team,
    drawPosition: index + 1,
    originalTeamNumber: index + 1,
  }));
}

export function reorderRunOrderTeams(
  teams: Team[],
  movingTeamId: string,
  targetTeamId: string,
) {
  const movingTeam = teams.find((team) => team.id === movingTeamId);
  const targetTeam = teams.find((team) => team.id === targetTeamId);
  if (
    !movingTeam ||
    !targetTeam ||
    movingTeam.id === targetTeam.id ||
    movingTeam.eventId !== targetTeam.eventId ||
    movingTeam.round !== targetTeam.round ||
    movingTeam.scratched ||
    targetTeam.scratched
  ) {
    return teams;
  }
  const roundTeams = teams
    .filter(
      (team) =>
        team.eventId === movingTeam.eventId &&
        team.round === movingTeam.round &&
        !team.scratched,
    )
    .sort((a, b) => a.drawPosition - b.drawPosition);
  const positions = roundTeams.map((team) => team.drawPosition);
  const movingIndex = roundTeams.findIndex((team) => team.id === movingTeamId);
  const targetIndex = roundTeams.findIndex((team) => team.id === targetTeamId);
  const reordered = [...roundTeams];
  const [moved] = reordered.splice(movingIndex, 1);
  reordered.splice(targetIndex, 0, moved);
  const nextPositions = new Map(
    reordered.map((team, index) => [team.id, positions[index]]),
  );
  return teams.map((team) => {
    const drawPosition = nextPositions.get(team.id);
    return drawPosition === undefined || drawPosition === team.drawPosition
      ? team
      : { ...team, drawPosition };
  });
}

export function repeatedTeamPairKeys(teams: Team[]) {
  const pairCounts = teams
    .filter((team) => team.round === 1 && !team.scratched)
    .reduce((counts, team) => {
      const key = pairKey(team.headerId, team.heelerId);
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return counts;
    }, new Map<string, number>());
  return new Set(
    [...pairCounts.entries()]
      .filter(([, count]) => count > 1)
      .map(([key]) => key),
  );
}

function pickAndDrawTeams(
  event: ArenaEvent,
  fixedTeams: Team[],
  contestants: Contestant[],
  registrations: EventRegistration[],
) {
  const baseTeams = fixedTeams.filter(
    (team) =>
      team.eventId === event.id &&
      !team.generated &&
      !team.scratched &&
      entryClearedForDraw(team) &&
      pickedTeamRidersMissingFromDraw(
        registrations,
        event.id,
        team,
      ).length === 0 &&
      teamEligibleForCompetition(event, team, contestants),
  );
  const activeDrawEntries = registrations.filter(
    (registration) =>
      registration.eventId === event.id &&
      registration.status === "entered" &&
      !registration.sourceTeamId &&
      entryClearedForDraw(registration),
  );
  const headers = activeDrawEntries
    .filter((registration) => registration.role === "Header")
    .flatMap((registration) =>
      Array.from({ length: registration.entries }, (_, index) => ({
        contestantId: registration.contestantId,
        entryNumber: index + 1,
        horseName: registration.horseName,
      })),
    );
  const heelers = activeDrawEntries
    .filter((registration) => registration.role === "Heeler")
    .flatMap((registration) =>
      Array.from({ length: registration.entries }, (_, index) => ({
        contestantId: registration.contestantId,
        entryNumber: index + 1,
        horseName: registration.horseName,
      })),
    );
  const used = new Set(baseTeams.map((team) => pairKey(team.headerId, team.heelerId)));
  const generated: Team[] = [];

  if (headers.length && heelers.length) {
    const count = Math.max(headers.length, heelers.length);
    type DrawEntry = (typeof headers)[number] & { freeRun: boolean };
    type DrawPair = { header: DrawEntry; heeler: DrawEntry };
    let completedPairs: DrawPair[] | null = null;

    for (let attempt = 0; attempt < 250 && !completedPairs; attempt += 1) {
      const availableHeaders = shuffle(expandPoolWithFreeRuns(headers, count));
      const availableHeelers = shuffle(expandPoolWithFreeRuns(heelers, count));
      const attemptUsed = new Set(used);
      const pairs: DrawPair[] = [];

      for (let index = 0; index < count; index += 1) {
        const header = availableHeaders[index];
        let selectedIndex = availableHeelers.findIndex(
          (heeler, candidateIndex) =>
            candidateIndex >= index &&
            eligiblePair(
              event,
              header.contestantId,
              heeler.contestantId,
              contestants,
            ) &&
            !attemptUsed.has(
              pairKey(header.contestantId, heeler.contestantId),
            ),
        );
        if (selectedIndex < 0 && event.allowRepeatPartners) {
          selectedIndex = availableHeelers.findIndex(
            (heeler, candidateIndex) =>
              candidateIndex >= index &&
              eligiblePair(
                event,
                header.contestantId,
                heeler.contestantId,
                contestants,
              ),
          );
        }
        if (selectedIndex < 0) break;

        [availableHeelers[index], availableHeelers[selectedIndex]] = [
          availableHeelers[selectedIndex],
          availableHeelers[index],
        ];
        const heeler = availableHeelers[index];
        attemptUsed.add(pairKey(header.contestantId, heeler.contestantId));
        pairs.push({ header, heeler });
      }
      if (pairs.length === count) completedPairs = pairs;
    }

    completedPairs?.forEach(({ header, heeler }) => {
      used.add(pairKey(header.contestantId, heeler.contestantId));
      generated.push(
        newTeam(
          event.id,
          header.contestantId,
          heeler.contestantId,
          baseTeams.length + generated.length + 1,
          1,
          header.entryNumber,
          heeler.entryNumber,
          header.freeRun,
          heeler.freeRun,
          header.horseName,
          heeler.horseName,
        ),
      );
    });
  }
  return [
    ...spaceDrawTeamsApart(generated),
    ...spaceDrawTeamsApart(baseTeams),
  ].map((team, index) => ({
    ...team,
    drawPosition: index + 1,
    originalTeamNumber: index + 1,
  }));
}

function roundRobinTeams(
  event: ArenaEvent,
  contestants: Contestant[],
  registrations: EventRegistration[],
) {
  const active = registrations.filter(
    (registration) =>
      registration.eventId === event.id &&
      registration.status === "entered" &&
      entryClearedForDraw(registration),
  );
  const headerEntries = active.filter(
    (registration) => registration.role === "Header",
  );
  const heelerEntries = active.filter(
    (registration) => registration.role === "Heeler",
  );
  const pairings = headerEntries.flatMap((header) =>
    heelerEntries
      .filter((heeler) =>
        eligiblePair(
          event,
          header.contestantId,
          heeler.contestantId,
          contestants,
        ),
      )
      .flatMap((heeler) => {
        const runs = event.allowRepeatPartners
          ? Math.max(header.entries, heeler.entries)
          : 1;
        return Array.from({ length: runs }, (_, index) => ({
          headerId: header.contestantId,
          heelerId: heeler.contestantId,
          entryNumber: index + 1,
          headerHorseName: header.horseName,
          heelerHorseName: heeler.horseName,
        }));
      }),
  );

  return spaceDrawTeamsApart(
    shuffle(pairings).map((pair, index) =>
      newTeam(
        event.id,
        pair.headerId,
        pair.heelerId,
        index + 1,
        1,
        pair.entryNumber,
        pair.entryNumber,
        false,
        false,
        pair.headerHorseName,
        pair.heelerHorseName,
      ),
    ),
  );
}

export function generateCompetitionDraw(
  event: ArenaEvent,
  registrations: EventRegistration[],
  teams: Team[],
  contestants: Contestant[],
  options: { rotationSize?: number } = {},
) {
  if (event.competitionType === "draw-pot") {
    if (options.rotationSize && options.rotationSize > 0) {
      const byRotation = drawPotTeamsByRotation(
        event,
        registrations,
        contestants,
        options.rotationSize,
      );
      if (byRotation) return byRotation;
      // Pairing rules could not be met inside the rotations; draw normally and
      // split afterwards.
      const fallback = drawPotTeams(event, registrations, contestants);
      return fallback.length
        ? assignRotations(fallback, event.id, options.rotationSize)
        : fallback;
    }
    return drawPotTeams(event, registrations, contestants);
  }
  if (event.competitionType === "pick-and-draw") {
    return pickAndDrawTeams(event, teams, contestants, registrations);
  }
  if (event.competitionType === "round-robin") {
    return roundRobinTeams(event, contestants, registrations);
  }
  const baseTeams = teams.filter(
    (team) =>
      team.eventId === event.id &&
      !team.generated &&
      !team.scratched &&
      entryClearedForDraw(team) &&
      teamEligibleForCompetition(event, team, contestants),
  );
  const fixedTeams = spaceDrawTeamsApart(
    shuffle(baseTeams).map((team) => ({
      ...team,
      round: 1,
      status: "ready" as const,
      rawTime: null,
      penalties: 0,
      points: 0,
    })),
  );
  if (event.competitionType === "slide") {
    const drawTeams = drawPotTeams(event, registrations, contestants);
    return [...drawTeams, ...fixedTeams].map((team, index) => ({
      ...team,
      drawPosition: index + 1,
      originalTeamNumber: index + 1,
    }));
  }
  return fixedTeams;
}

export type DrawPairingProblem = {
  contestantId: string;
  name: string;
  role: "Header" | "Heeler";
  handicap: number;
  entries: number;
  eligiblePartners: number;
  reason: string;
};

/**
 * Explains why a draw cannot be completed by naming each draw entry that
 * cannot find enough eligible partners under the event limits.
 */
export function drawPairingProblems(
  event: ArenaEvent,
  registrations: EventRegistration[],
  teams: Team[],
  contestants: Contestant[],
  explainCollisions = false,
): DrawPairingProblem[] {
  const active = registrations.filter(
    (registration) =>
      registration.eventId === event.id &&
      registration.status === "entered" &&
      registration.entries > 0 &&
      (event.competitionType !== "pick-and-draw" || !registration.sourceTeamId) &&
      entryClearedForDraw(registration),
  );
  const byRole = (role: "Header" | "Heeler") => {
    const entries = new Map<string, number>();
    active
      .filter((registration) => registration.role === role)
      .forEach((registration) => {
        entries.set(
          registration.contestantId,
          (entries.get(registration.contestantId) ?? 0) + registration.entries,
        );
      });
    return entries;
  };
  const headers = byRole("Header");
  const heelers = byRole("Heeler");
  if (!headers.size || !heelers.size) return [];
  const sum = (entries: Map<string, number>) =>
    [...entries.values()].reduce((total, count) => total + count, 0);
  const headerRuns = sum(headers);
  const heelerRuns = sum(heelers);
  const drawCount = Math.max(headerRuns, heelerRuns);
  // The short side is padded with free runs, spread across its riders, so
  // each rider there must find partners for their share of the extra runs.
  const extraRunsFor = (role: "Header" | "Heeler", pool: Map<string, number>) => {
    const extra = drawCount - (role === "Header" ? headerRuns : heelerRuns);
    return extra > 0 ? Math.ceil(extra / pool.size) : 0;
  };
  const pickedPairs = new Set(
    teams
      .filter(
        (team) =>
          team.eventId === event.id && !team.generated && !team.scratched,
      )
      .map((team) => pairKey(team.headerId, team.heelerId)),
  );
  const contestantById = new Map(
    contestants.map((contestant) => [contestant.id, contestant]),
  );
  const maxHandicap = event.maxContestantHandicap ?? 10;
  const problems: DrawPairingProblem[] = [];
  type TightEntry = DrawPairingProblem & { slack: number; partnerNames: string[] };
  const tight: TightEntry[] = [];
  const check = (
    role: "Header" | "Heeler",
    own: Map<string, number>,
    partners: Map<string, number>,
  ) => {
    const freeRuns = extraRunsFor(role, own);
    own.forEach((paidEntries, contestantId) => {
      const entries = paidEntries + freeRuns;
      const contestant = contestantById.get(contestantId);
      const name = contestant?.name ?? "Unknown contestant";
      const handicap =
        role === "Header"
          ? contestant?.headerHandicap ?? 0
          : contestant?.heelerHandicap ?? 0;
      if (!contestantEligibleForRole(event, contestant, role)) {
        problems.push({
          contestantId,
          name,
          role,
          handicap,
          entries,
          eligiblePartners: 0,
          reason: `${name} is a #${handicap} ${role.toLowerCase()} but this roping is capped at #${maxHandicap} per rider.`,
        });
        return;
      }
      const partnerRole = role === "Header" ? "Heeler" : "Header";
      let eligiblePartners = 0;
      let eligibleRuns = 0;
      let blockedByPick = 0;
      const partnerNames: string[] = [];
      partners.forEach((partnerEntries, partnerId) => {
        if (partnerId === contestantId) return;
        const headerId = role === "Header" ? contestantId : partnerId;
        const heelerId = role === "Header" ? partnerId : contestantId;
        if (!eligiblePair(event, headerId, heelerId, contestants)) return;
        if (
          !event.allowRepeatPartners &&
          !event.allowSamePartnerDrawAndPick &&
          pickedPairs.has(pairKey(headerId, heelerId))
        ) {
          blockedByPick += 1;
          return;
        }
        eligiblePartners += 1;
        eligibleRuns += partnerEntries;
        partnerNames.push(contestantById.get(partnerId)?.name ?? "Unknown");
      });
      const maxPartnerHandicap = event.handicapTotal - handicap;
      const runsLabel =
        freeRuns > 0
          ? `${entries} runs (${paidEntries} paid + ${freeRuns} free)`
          : `${entries} ${entries === 1 ? "entry" : "entries"}`;
      if (eligiblePartners === 0) {
        problems.push({
          contestantId,
          name,
          role,
          handicap,
          entries,
          eligiblePartners,
          reason: `${name} (#${handicap} ${role.toLowerCase()}) has no eligible ${partnerRole.toLowerCase()} in the draw — needs a #${Math.max(0, maxPartnerHandicap)} or lower${blockedByPick ? `; ${blockedByPick} possible partner${blockedByPick === 1 ? " is" : "s are"} already picked with them` : ""}.`,
        });
        return;
      }
      const capacity = event.allowRepeatPartners ? eligibleRuns : eligiblePartners;
      if (capacity < entries) {
        problems.push({
          contestantId,
          name,
          role,
          handicap,
          entries,
          eligiblePartners,
          reason: `${name} (#${handicap} ${role.toLowerCase()}) has ${runsLabel} but only ${eligiblePartners} eligible ${partnerRole.toLowerCase()}${eligiblePartners === 1 ? "" : "s"} (#${Math.max(0, maxPartnerHandicap)} or lower): ${partnerNames.join(", ")}. Reduce the entries or enable repeat partner runs.`,
        });
        return;
      }
      tight.push({
        contestantId,
        name,
        role,
        handicap,
        entries,
        eligiblePartners,
        slack: capacity - entries,
        partnerNames,
        reason: `${name} (#${handicap} ${role.toLowerCase()}) has ${runsLabel} and can only rope with ${eligiblePartners} ${partnerRole.toLowerCase()}${eligiblePartners === 1 ? "" : "s"}: ${partnerNames.join(", ")}.`,
      });
    });
  };
  check("Header", headers, heelers);
  check("Heeler", heelers, headers);
  if (problems.length || !explainCollisions) return problems;
  // Every rider has enough partners on paper, yet the pairings still collide
  // with each other, so name the riders with the least room to move.
  return tight
    .sort((left, right) => left.slack - right.slack || left.name.localeCompare(right.name))
    .slice(0, 4)
    .map(({ slack: _slack, partnerNames: _partnerNames, ...problem }) => problem);
}

export function calculatePurse(
  event: ArenaEvent,
  teamCount: number,
  payingTeams = teamCount,
) {
  if (event.payoutMode === "formula") {
    const tier = payoutFormulaTier(payingTeams);
    return Math.max(
      0,
      teamCount * event.entryFee * (tier.payoutPercent / 100) +
        event.addedMoney,
    );
  }
  const feeBase = Math.max(0, event.entryFee - event.officeCharge - event.stockCharge);
  const producerFee = feeBase * (event.producerFeePercent / 100);
  const payoutPerEntry = Math.max(0, feeBase - producerFee);
  return Math.max(0, teamCount * payoutPerEntry + event.addedMoney);
}

export function calculatePayouts(
  purse: number,
  qualifiedTeams: number,
  configuredPercentages = [50, 30, 20],
) {
  if (qualifiedTeams <= 0) return [];
  const configured = configuredPercentages
    .filter((percentage) => percentage > 0)
    .slice(0, qualifiedTeams);
  const total = configured.reduce((sum, percentage) => sum + percentage, 0);
  const percentages =
    qualifiedTeams === 1 || total === 0
      ? [1]
      : configured.map((percentage) => percentage / total);
  return percentages.slice(0, qualifiedTeams).map((percentage, index) => ({
    place: index + 1,
    percentage,
    amount: Math.round(purse * percentage * 100) / 100,
  }));
}

export function qualificationRequiredForAdvancement(
  event: ArenaEvent | undefined,
  fromRound: number,
) {
  if (!event) return true;
  const progressiveAfter = event.progressiveAfterRound ?? 0;
  return progressiveAfter > 0 && fromRound >= progressiveAfter;
}

export function applyRunResult(
  teams: Team[],
  teamId: string,
  update: Partial<Team>,
  maxRounds: number,
  shortGoTeams = 0,
  event?: ArenaEvent,
  contestants: Contestant[] = [],
) {
  const source = teams.find((team) => team.id === teamId);
  if (!source) return teams;

  let nextTeams = teams.map((team) =>
    team.id === teamId ? { ...team, ...update } : team,
  );
  const qualified = update.status === "complete";
  const resultRecorded = qualified || update.status === "no-time";
  const advances =
    qualified ||
    (resultRecorded &&
      !qualificationRequiredForAdvancement(event, source.round));
  const sameTeam = (team: Team) =>
    team.eventId === source.eventId &&
    team.headerId === source.headerId &&
    team.heelerId === source.heelerId &&
    (team.headerEntryNumber ?? 1) === (source.headerEntryNumber ?? 1) &&
    (team.heelerEntryNumber ?? 1) === (source.heelerEntryNumber ?? 1);

  if (!advances) {
    if (qualificationRequiredForAdvancement(event, source.round)) {
      nextTeams = nextTeams.filter(
        (team) => !(sameTeam(team) && team.round > source.round),
      );
    }
    return syncShortGoFinalists(
      nextTeams,
      source.eventId,
      maxRounds,
      shortGoTeams,
      event,
      contestants,
    );
  }

  if (source.round >= maxRounds) return nextTeams;
  const nextRound = source.round + 1;
  if (nextRound === maxRounds) {
    return syncShortGoFinalists(
      nextTeams,
      source.eventId,
      maxRounds,
      shortGoTeams,
      event,
      contestants,
    );
  }
  if (
    nextTeams.some(
      (team) => sameTeam(team) && team.round === source.round + 1,
    )
  ) {
    return nextTeams;
  }
  const nextDrawPosition =
    nextTeams.filter(
      (team) => team.eventId === source.eventId && team.round === nextRound,
    ).length + 1;
  nextTeams.push({
    ...source,
    ...update,
    id: `team-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    drawPosition: nextDrawPosition,
    originalTeamNumber: source.originalTeamNumber ?? source.drawPosition,
    round: nextRound,
    status: "ready",
    rawTime: null,
    penalties: 0,
    notes: "",
    checkedIn: false,
    generated: true,
    points: 0,
    predictionClosesAt: undefined,
  });
  return nextTeams;
}

function entryKey(team: Team) {
  return [
    team.eventId,
    team.headerId,
    team.heelerId,
    team.headerEntryNumber ?? 1,
    team.heelerEntryNumber ?? 1,
  ].join("|");
}

export function assignOriginalTeamNumbers(teams: Team[]) {
  const roundOneNumbers = new Map(
    teams
      .filter((team) => team.round === 1)
      .map((team) => [entryKey(team), team.originalTeamNumber ?? team.drawPosition]),
  );
  return teams.map((team) => ({
    ...team,
    originalTeamNumber:
      team.originalTeamNumber ??
      // Round 1 defines the team numbers; only later rounds inherit by entry key.
      (team.round === 1 ? team.drawPosition : roundOneNumbers.get(entryKey(team))) ??
      team.drawPosition,
  }));
}

export function resetInheritedPredictionCutoffs(teams: Team[]) {
  const byEntryAndRound = new Map(
    teams.map((team) => [`${entryKey(team)}|${team.round}`, team]),
  );
  return teams.map((team) => {
    if (team.round <= 1 || !team.predictionClosesAt) return team;
    const previousRound = byEntryAndRound.get(
      `${entryKey(team)}|${team.round - 1}`,
    );
    return previousRound?.predictionClosesAt === team.predictionClosesAt
      ? { ...team, predictionClosesAt: undefined }
      : team;
  });
}

function syncShortGoFinalists(
  teams: Team[],
  eventId: string,
  maxRounds: number,
  shortGoTeams: number,
  event?: ArenaEvent,
  contestants: Contestant[] = [],
) {
  if (maxRounds < 2) return teams;

  const finalRound = maxRounds;
  const qualifierRound = finalRound - 1;
  const qualifierTeams = teams.filter(
    (team) =>
      team.eventId === eventId &&
      team.round === qualifierRound &&
      !team.scratched,
  );
  const finalTeams = teams.filter(
    (team) => team.eventId === eventId && team.round === finalRound,
  );
  if (
    !qualifierTeams.length ||
    qualifierTeams.some((team) => team.status === "ready")
  ) {
    return teams;
  }
  const finalRoundStarted = finalTeams.some(
    (team) => team.status !== "ready" || team.rawTime !== null,
  );
  const requireQualified =
    shortGoTeams > 0 ||
    qualificationRequiredForAdvancement(event, qualifierRound);

  const finalists = qualifierTeams
    .filter((team) =>
      requireQualified
        ? team.status === "complete" && team.rawTime !== null
        : team.status === "complete" || team.status === "no-time",
    )
    .map((qualifier) => {
      const key = entryKey(qualifier);
      const completedRounds = teams.filter(
        (team) =>
          entryKey(team) === key &&
          team.round <= qualifierRound &&
          team.status === "complete" &&
          team.rawTime !== null,
      );
      return {
        qualifier,
        // Teams with a no-time round are out of the average; they rope first.
        qualifiedForAverage: completedRounds.length >= qualifierRound,
        total: completedRounds.reduce(
          (sum, team) =>
            sum +
            (event
              ? (officialRunTime(event, team, contestants, teams) ?? 0)
              : (team.rawTime ?? 0) + team.penalties),
          0,
        ),
      };
    })
    .sort(
      (a, b) =>
        Number(b.qualifiedForAverage) - Number(a.qualifiedForAverage) ||
        a.total - b.total ||
        a.qualifier.drawPosition - b.qualifier.drawPosition,
    )
    .slice(0, shortGoTeams > 0 ? shortGoTeams : undefined)
    .sort(
      (a, b) =>
        Number(a.qualifiedForAverage) - Number(b.qualifiedForAverage) ||
        b.total - a.total ||
        a.qualifier.drawPosition - b.qualifier.drawPosition,
    );

  if (finalRoundStarted) {
    if (requireQualified) return teams;
    // The final round is underway; only append teams that are still missing
    // (e.g. no-time teams blocked before non-progressive advancement existed).
    const existingKeys = new Set(finalTeams.map((team) => entryKey(team)));
    const missing = finalists.filter(
      ({ qualifier }) => !existingKeys.has(entryKey(qualifier)),
    );
    if (!missing.length) return teams;
    const maxDrawPosition = finalTeams.reduce(
      (max, team) => Math.max(max, team.drawPosition),
      0,
    );
    return [
      ...teams,
      ...missing.map(({ qualifier }, index) => ({
        ...qualifier,
        id: `team-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
        drawPosition: maxDrawPosition + index + 1,
        originalTeamNumber:
          qualifier.originalTeamNumber ?? qualifier.drawPosition,
        round: finalRound,
        status: "ready" as const,
        rawTime: null,
        penalties: 0,
        notes: "",
        checkedIn: false,
        generated: true,
        points: 0,
        rotation: undefined,
        predictionClosesAt: undefined,
        rolled: undefined,
      })),
    ];
  }

  const withoutReadyFinalists = teams.filter(
    (team) =>
      !(
        team.eventId === eventId &&
        team.round === finalRound &&
        team.status === "ready"
      ),
  );
  const existingFinalists = new Map(
    finalTeams.map((team) => [entryKey(team), team]),
  );
  return [
    ...withoutReadyFinalists,
    ...finalists.map(({ qualifier }, index) => {
      const existing = existingFinalists.get(entryKey(qualifier));
      return {
        ...qualifier,
        ...existing,
        id:
          existing?.id ??
          `team-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
        drawPosition: index + 1,
        // Final-round teams are renumbered by standings: slowest qualifier
        // ropes first as the highest number, fastest ropes last as Team #1.
        originalTeamNumber: finalists.length - index,
        round: finalRound,
        status: "ready" as const,
        rawTime: null,
        penalties: 0,
        notes: existing?.notes ?? "",
        checkedIn: existing?.checkedIn ?? false,
        generated: true,
        points: 0,
        rotation: undefined,
        predictionClosesAt: existing?.predictionClosesAt,
        rolled: existing?.rolled,
      };
    }),
  ];
}

export const ROTATION_SIZE_MIN = 20;
export const ROTATION_SIZE_MAX = 100;

export function rotationsEnabled(event?: Pick<ArenaEvent, "rotationSize"> | null) {
  return (event?.rotationSize ?? 0) > 0;
}

export function rotationCount(event: ArenaEvent, teams: Team[]) {
  if (!rotationsEnabled(event)) return 0;
  return teams
    .filter((team) => team.eventId === event.id && team.round === 1)
    .reduce((max, team) => Math.max(max, team.rotation ?? 0), 0);
}

/**
 * Splits the Round 1 draw into rotations of roughly `size` teams and renumbers
 * the draw so each rotation is a contiguous block (1–100, 101–200, …).
 *
 * Teams are grouped so that each rider's runs in a position stay inside one
 * rotation (they can go home once their rotation is done), and a rider who both
 * heads and heels does each job in a different rotation so they are not
 * switching horses between runs. Within a rotation the original draw order is kept.
 */
export function assignRotations(
  teams: Team[],
  eventId: string,
  size: number,
) {
  const rotationSize = Math.min(
    ROTATION_SIZE_MAX,
    Math.max(ROTATION_SIZE_MIN, Math.round(size)),
  );
  const roundOne = teams
    .filter((team) => team.eventId === eventId && team.round === 1)
    .sort((a, b) => a.drawPosition - b.drawPosition);
  if (!roundOne.length) return teams;
  const count = Math.max(1, Math.ceil(roundOne.length / rotationSize));
  const maxSize = Math.ceil(roundOne.length / count);
  const minSize = Math.floor(roundOne.length / count);

  const SPLIT_COST = 2; // a rider's runs in one position spread over extra rotations
  const HORSE_COST = 3; // a rider heading and heeling inside the same rotation
  const heading: Map<string, number>[] = Array.from({ length: count }, () => new Map());
  const heeling: Map<string, number>[] = Array.from({ length: count }, () => new Map());
  const filled = Array.from({ length: count }, () => 0);
  const placement = new Map<string, number>();

  const bump = (table: Map<string, number>, rider: string, delta: number) => {
    const next = (table.get(rider) ?? 0) + delta;
    if (next <= 0) table.delete(rider);
    else table.set(rider, next);
  };
  const place = (team: Team, rotation: number, delta: 1 | -1) => {
    filled[rotation] += delta;
    bump(heading[rotation], team.headerId, delta);
    bump(heeling[rotation], team.heelerId, delta);
    if (delta === 1) placement.set(team.id, rotation);
  };
  // Cost of a rider's current placement: runs outside their busiest rotation
  // for each position (so they can go home after one rotation), plus a
  // penalty for every rotation where they both head and heel. Counting runs
  // rather than rotations gives the local search a gradient to follow.
  const riderCost = (rider: string) => {
    let headRuns = 0;
    let heelRuns = 0;
    let headPeak = 0;
    let heelPeak = 0;
    let headRotations = 0;
    let heelRotations = 0;
    let conflicts = 0;
    for (let rotation = 0; rotation < count; rotation += 1) {
      const headsHere = heading[rotation].get(rider) ?? 0;
      const heelsHere = heeling[rotation].get(rider) ?? 0;
      headRuns += headsHere;
      heelRuns += heelsHere;
      headPeak = Math.max(headPeak, headsHere);
      heelPeak = Math.max(heelPeak, heelsHere);
      if (headsHere) headRotations += 1;
      if (heelsHere) heelRotations += 1;
      if (headsHere && heelsHere) conflicts += Math.min(headsHere, heelsHere);
    }
    return (
      SPLIT_COST *
        3 *
        (Math.max(headRotations, 1) - 1 + Math.max(heelRotations, 1) - 1) +
      SPLIT_COST * (headRuns - headPeak + heelRuns - heelPeak) +
      HORSE_COST * conflicts
    );
  };
  const ridersOf = (...entries: Team[]) =>
    [...new Set(entries.flatMap((team) => [team.headerId, team.heelerId]))];
  const costOf = (riders: string[]) =>
    riders.reduce((sum, rider) => sum + riderCost(rider), 0);

  // Pass 1: fill one rotation at a time. Each pick is the unplaced team that
  // best reuses riders already working that end in this rotation, avoids
  // riders who work the other end here, and avoids pulling in riders who are
  // already settled in an earlier rotation.
  const remaining = new Set(roundOne);
  const roleScore = (
    rider: string,
    same: Map<string, number>[],
    other: Map<string, number>[],
    rotation: number,
  ) => {
    if (same[rotation].has(rider)) return SPLIT_COST * 2;
    const elsewhere = same.some((table, index) => index !== rotation && table.has(rider));
    const horse = other[rotation].has(rider) ? HORSE_COST * 2 : 0;
    return (elsewhere ? -SPLIT_COST : 0) - horse;
  };
  for (let rotation = 0; rotation < count; rotation += 1) {
    const target =
      rotation === count - 1
        ? remaining.size
        : rotation < roundOne.length % count || roundOne.length % count === 0
          ? maxSize
          : minSize;
    while (filled[rotation] < target && remaining.size) {
      let best: Team | null = null;
      let bestScore = -Infinity;
      for (const team of remaining) {
        const score =
          roleScore(team.headerId, heading, heeling, rotation) +
          roleScore(team.heelerId, heeling, heading, rotation);
        if (score > bestScore) {
          bestScore = score;
          best = team;
        }
      }
      if (!best) break;
      remaining.delete(best);
      place(best, rotation, 1);
    }
  }
  for (const team of remaining) place(team, count - 1, 1);

  // Pass 2: local search — move or swap teams between rotations while it
  // lowers the number of split riders and horse changes.
  for (let pass = 0; pass < 20; pass += 1) {
    let improved = false;
    for (const team of roundOne) {
      const from = placement.get(team.id)!;
      for (let to = 0; to < count; to += 1) {
        if (to === from) continue;
        if (filled[to] < maxSize && filled[from] > minSize) {
          const riders = ridersOf(team);
          const before = costOf(riders);
          place(team, from, -1);
          place(team, to, 1);
          if (costOf(riders) < before) {
            improved = true;
            break;
          }
          place(team, to, -1);
          place(team, from, 1);
        }
        let swapped = false;
        for (const other of roundOne) {
          if (placement.get(other.id) !== to) continue;
          const riders = ridersOf(team, other);
          const before = costOf(riders);
          place(team, from, -1);
          place(other, to, -1);
          place(team, to, 1);
          place(other, from, 1);
          if (costOf(riders) < before) {
            swapped = true;
            break;
          }
          place(team, to, -1);
          place(other, from, -1);
          place(team, from, 1);
          place(other, to, 1);
        }
        if (swapped) {
          improved = true;
          break;
        }
      }
    }
    if (!improved) break;
  }

  // Renumber so rotation 1 holds the lowest team numbers, keeping draw order inside each rotation.
  const numbering = new Map<string, number>();
  let nextNumber = 1;
  for (let rotation = 0; rotation < count; rotation += 1) {
    roundOne
      .filter((team) => placement.get(team.id) === rotation)
      .forEach((team) => {
        numbering.set(team.id, nextNumber);
        nextNumber += 1;
      });
  }

  return teams.map((team) => {
    if (team.eventId !== eventId) return team;
    if (team.round === 1 && placement.has(team.id)) {
      const drawPosition = numbering.get(team.id)!;
      return {
        ...team,
        rotation: placement.get(team.id)! + 1,
        drawPosition,
        originalTeamNumber: drawPosition,
      };
    }
    return team;
  });
}

export function clearRotations(teams: Team[], eventId: string) {
  return teams.map((team) =>
    team.eventId === eventId && team.rotation !== undefined
      ? { ...team, rotation: undefined }
      : team,
  );
}

export type RunDeskStage = { round: number; rotation?: number };

/** Penalty calls on a run: "Barrier", "One leg", "Barrier · One leg", or "" when clean. Older runs fall back to seconds. */
export function runPenaltyLabel(
  team: Pick<Team, "penalties" | "barrierPenalty" | "legPenalty">,
) {
  const calls = [
    team.barrierPenalty ? "Barrier" : "",
    team.legPenalty ? "One leg" : "",
  ].filter(Boolean);
  if (calls.length) return calls.join(" · ");
  return team.penalties > 0 ? `+${team.penalties}s` : "";
}

/** "Header miss" / "Heeler miss" when the end that missed was recorded, else "No time". */
export function noTimeLabel(team: Pick<Team, "noTimeReason">) {
  return team.noTimeReason === "header"
    ? "Header miss"
    : team.noTimeReason === "heeler"
      ? "Heeler miss"
      : "No time";
}

/** Result detail shown beside a recorded run: the penalty calls or the miss. */
export function runResultDetail(
  team: Pick<Team, "status" | "penalties" | "barrierPenalty" | "legPenalty" | "noTimeReason">,
) {
  if (team.status === "no-time") {
    const calls = runPenaltyLabel(team);
    return calls ? `${noTimeLabel(team)} · ${calls}` : noTimeLabel(team);
  }
  if (team.status === "complete") return runPenaltyLabel(team) || "Clean";
  return "";
}

/**
 * Keeps the Run Desk clock in step with recorded results: it starts at the
 * first recorded run, stops once no team is left to rope, and clears when
 * every result has been cleared. Returns the same event when nothing changes.
 */
export function advanceRopingClock(
  event: ArenaEvent,
  teams: Team[],
  now = new Date().toISOString(),
): ArenaEvent {
  const eventTeams = teams.filter(
    (team) => team.eventId === event.id && !team.scratched,
  );
  const hasResult = eventTeams.some((team) => team.status !== "ready");
  const pending = eventTeams.some((team) => team.status === "ready");
  const startedAt = hasResult ? event.ropingClockStartedAt ?? now : undefined;
  const stoppedAt =
    hasResult && !pending ? event.ropingClockStoppedAt ?? now : undefined;
  if (
    startedAt === event.ropingClockStartedAt &&
    stoppedAt === event.ropingClockStoppedAt
  ) {
    return event;
  }
  return { ...event, ropingClockStartedAt: startedAt, ropingClockStoppedAt: stoppedAt };
}

/** Elapsed roping time formatted as H:MM:SS. */
export function formatRopingClock(startedAt: string, endedAt: string) {
  const elapsed = Math.max(0, Date.parse(endedAt) - Date.parse(startedAt));
  const totalSeconds = Math.floor(elapsed / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** Ordered Run Desk stages: each rotation runs its preliminary rounds back to back, then one short round. */
export function runDeskStages(event: ArenaEvent, teams: Team[]): RunDeskStage[] {
  const rounds = Math.max(event.rounds ?? 1, 1);
  const rotations = rotationCount(event, teams);
  if (!rotations || rounds < 2) {
    return Array.from({ length: rounds }, (_, index) => ({ round: index + 1 }));
  }
  const stages: RunDeskStage[] = [];
  for (let rotation = 1; rotation <= rotations; rotation += 1) {
    for (let round = 1; round < rounds; round += 1) {
      stages.push({ round, rotation });
    }
  }
  stages.push({ round: rounds });
  return stages;
}

export function stageTeams(teams: Team[], stage: RunDeskStage) {
  return teams.filter(
    (team) =>
      team.round === stage.round &&
      (stage.rotation === undefined || team.rotation === stage.rotation),
  );
}

export function stageLabel(stage: RunDeskStage) {
  return stage.rotation
    ? `Round ${stage.round} · Rotation ${stage.rotation}`
    : `Round ${stage.round}`;
}

export function reconcileQualifiedAdvancements(
  teams: Team[],
  events: ArenaEvent[],
  contestants: Contestant[] = [],
) {
  return events.reduce((currentTeams, event) => {
    const completed = currentTeams
      .filter(
        (team) =>
          team.eventId === event.id &&
          ((team.status === "complete" && team.rawTime !== null) ||
            (team.status === "no-time" &&
              !team.scratched &&
              !qualificationRequiredForAdvancement(event, team.round))),
      )
      .sort((a, b) => a.round - b.round);

    return completed.reduce(
      (eventTeams, team) =>
        applyRunResult(
          eventTeams,
          team.id,
          {
            status: team.status,
            rawTime: team.rawTime,
            penalties: team.penalties,
            points: team.points,
          },
          event.rounds,
          event.shortGoTeams,
          event,
          contestants,
        ),
      currentTeams,
    );
  }, teams);
}
