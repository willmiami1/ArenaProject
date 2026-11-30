import type { ReservedSpot } from "./types";

// Riders reserve 2–12 runs per side (or none on a side they don't rope).
export const RESERVED_RUN_MIN = 2;
export const RESERVED_RUN_MAX = 12;
export const RESERVED_RUN_CHOICES = Array.from(
  { length: RESERVED_RUN_MAX - RESERVED_RUN_MIN + 1 },
  (_, index) => RESERVED_RUN_MIN + index,
);

// Stored runs are already clamped per event (a round robin stores 1), so only
// guard the overall range here.
export const normalizeReservedRuns = (value: unknown) => {
  const runs = Math.round(Number(value));
  if (!Number.isFinite(runs) || runs <= 0) return 0;
  return Math.min(RESERVED_RUN_MAX, runs);
};

export const reservedPositionForRuns = (
  headerRuns: number,
  heelerRuns: number,
): ReservedSpot["position"] | null => {
  if (headerRuns > 0 && heelerRuns > 0) return "Both";
  if (headerRuns > 0) return "Header";
  if (heelerRuns > 0) return "Heeler";
  return null;
};

// Older reservations only carry a position; treat them as the minimum runs.
export const reservedHeaderRuns = (
  spot: Pick<ReservedSpot, "position" | "headerRuns">,
) =>
  spot.headerRuns !== undefined
    ? normalizeReservedRuns(spot.headerRuns)
    : spot.position !== "Heeler"
      ? RESERVED_RUN_MIN
      : 0;

export const reservedHeelerRuns = (
  spot: Pick<ReservedSpot, "position" | "heelerRuns">,
) =>
  spot.heelerRuns !== undefined
    ? normalizeReservedRuns(spot.heelerRuns)
    : spot.position !== "Header"
      ? RESERVED_RUN_MIN
      : 0;

export const reservedRunTotals = (spots: ReservedSpot[]) =>
  spots.reduce(
    (totals, spot) => ({
      headerRuns: totals.headerRuns + reservedHeaderRuns(spot),
      heelerRuns: totals.heelerRuns + reservedHeelerRuns(spot),
    }),
    { headerRuns: 0, heelerRuns: 0 },
  );

export interface ReservedRunLimitSource {
  competitionType?: string;
  entriesAllowed?: number;
  maxRuns?: number;
}

// Runs a rider may reserve per side: one in a round robin, otherwise the
// event's "Maximum runs allowed" setting (capped at 12). A `maxRuns` already
// computed by the Wix backend wins when present.
export const reservedRunLimit = (event: ReservedRunLimitSource) => {
  if (event.competitionType === "round-robin") return 1;
  const provided = Math.round(Number(event.maxRuns));
  if (Number.isInteger(provided) && provided > 0) {
    return Math.min(RESERVED_RUN_MAX, provided);
  }
  const limit = Math.round(Number(event.entriesAllowed));
  return Number.isInteger(limit) && limit > 0
    ? Math.min(RESERVED_RUN_MAX, limit)
    : RESERVED_RUN_MAX;
};

export const reservedRunMinimum = (event: ReservedRunLimitSource) =>
  Math.min(RESERVED_RUN_MIN, reservedRunLimit(event));

export const reservedRunChoices = (event: ReservedRunLimitSource) => {
  const minimum = reservedRunMinimum(event);
  const maximum = reservedRunLimit(event);
  return Array.from(
    { length: maximum - minimum + 1 },
    (_, index) => minimum + index,
  );
};

export const clampReservedRuns = (
  value: unknown,
  event: ReservedRunLimitSource,
) => {
  const runs = normalizeReservedRuns(value);
  if (runs <= 0) return 0;
  return Math.min(reservedRunLimit(event), Math.max(reservedRunMinimum(event), runs));
};
