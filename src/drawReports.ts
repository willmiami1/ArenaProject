import type { ArenaEvent, Contestant, ReservedSpot, Team } from "./types";
import { teamHandicapTotal } from "./competition";
import { reservedHeaderRuns, reservedHeelerRuns } from "./reservedRuns";

const escapeHtml = (value: unknown) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const reportFileName = (eventName: string, suffix: string) => {
  const safeName = eventName
    .trim()
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  return `${safeName || "roping"}-${suffix}.html`;
};

export const positionCheckFileName = (eventName: string) =>
  reportFileName(eventName, "position-check");

export const riderPostingFileName = (eventName: string) =>
  reportFileName(eventName, "rider-posting");

const drawTeams = (event: ArenaEvent, teams: Team[]) =>
  teams
    .filter(
      (team) =>
        team.eventId === event.id && team.round === 1 && !team.scratched,
    )
    .sort(
      (left, right) =>
        (left.originalTeamNumber ?? left.drawPosition) -
        (right.originalTeamNumber ?? right.drawPosition),
    );

const reportShellStyles = `
    @page { margin: 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; color: #17201c; font: 13px Arial, sans-serif; }
    header { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; padding-bottom: 12px; border-bottom: 3px solid #285f46; }
    h1 { margin: 0 0 4px; font-size: 24px; }
    header p { margin: 0; color: #58645d; }
    header strong { color: #285f46; font-size: 18px; }
    footer { display: flex; justify-content: space-between; margin-top: 14px; color: #66716b; font-size: 9px; }`;

interface PositionEntry {
  name: string;
  handicap: number;
  entries: number;
  freeRuns: number;
}

const positionEntries = (
  teams: Team[],
  contestants: Contestant[],
  side: "header" | "heeler",
): PositionEntry[] => {
  const byId = new Map<string, PositionEntry>();
  teams.forEach((team) => {
    const riderId = side === "header" ? team.headerId : team.heelerId;
    const freeRun =
      side === "header" ? team.headerFreeRun : team.heelerFreeRun;
    const contestant = contestants.find((item) => item.id === riderId);
    const current = byId.get(riderId) ?? {
      name: contestant?.name ?? "Unknown",
      handicap:
        (side === "header"
          ? contestant?.headerHandicap
          : contestant?.heelerHandicap) ?? 0,
      entries: 0,
      freeRuns: 0,
    };
    current.entries += 1;
    if (freeRun) current.freeRuns += 1;
    byId.set(riderId, current);
  });
  return [...byId.values()].sort((left, right) =>
    left.name.localeCompare(right.name, undefined, { sensitivity: "base" }),
  );
};

export function positionCheckHtml(
  event: ArenaEvent,
  teams: Team[],
  contestants: Contestant[],
) {
  const included = drawTeams(event, teams);
  const headers = positionEntries(included, contestants, "header");
  const heelers = positionEntries(included, contestants, "heeler");
  const sideRows = (entries: PositionEntry[]) =>
    entries
      .map(
        (entry) => `<tr>
        <td class="name">${escapeHtml(entry.name)}${entry.freeRuns ? ' <b class="fr">FR</b>' : ""}</td>
        <td class="hc">${entry.handicap}</td>
        <td class="entries">${entry.entries}</td>
      </tr>`,
      )
      .join("");
  const sideTable = (title: string, entries: PositionEntry[]) => `<div class="side">
      <h2>${title} (${entries.reduce((total, entry) => total + entry.entries, 0)} entries)</h2>
      <table>
        <thead><tr><th>Name</th><th>HC</th><th>Entries</th></tr></thead>
        <tbody>${sideRows(entries) || '<tr><td colspan="3">No riders.</td></tr>'}</tbody>
      </table>
    </div>`;

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(event.name)} - Position Check</title>
  <style>${reportShellStyles}
    .sides { display: flex; gap: 24px; margin-top: 14px; align-items: flex-start; }
    .side { flex: 1; }
    .side h2 { margin: 0 0 8px; padding-bottom: 4px; font-size: 16px; color: #285f46; border-bottom: 2px solid #285f46; }
    table { width: 100%; border-collapse: collapse; }
    th { padding: 6px; color: #fff; background: #285f46; border: 1px solid #285f46; font-size: 10px; text-align: left; text-transform: uppercase; }
    td { padding: 6px; border: 1px solid #9fa8a2; }
    .name { font-size: 14px; font-weight: 600; }
    .hc, .entries { width: 18%; text-align: center; }
    .fr { color: #285f46; }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>${escapeHtml(event.name)}</h1>
      <p>${escapeHtml(event.date)} · ${escapeHtml(event.location)}</p>
    </div>
    <strong>Header / Heeler Position Check</strong>
  </header>
  <div class="sides">
    ${sideTable("Headers", headers)}
    ${sideTable("Heelers", heelers)}
  </div>
  <footer><span>Destiny Ranch Arena · Call each name to confirm riders are entered in the correct position.</span><span>${included.length} teams</span></footer>
</body>
</html>`;
}

export function riderPostingHtml(
  event: ArenaEvent,
  teams: Team[],
  contestants: Contestant[],
) {
  const included = drawTeams(event, teams);
  const names = new Map(
    contestants.map((contestant) => [contestant.id, contestant.name]),
  );
  const rotations = [
    ...new Set(included.map((team) => team.rotation).filter((value): value is number => Boolean(value))),
  ].sort((a, b) => a - b);
  const byRotation = rotations.length > 0;

  const riderBlocksFor = (teamsInGroup: Team[]) => {
    const riderIds = new Map<string, string>();
    teamsInGroup.forEach((team) => {
      riderIds.set(team.headerId, names.get(team.headerId) ?? "Unknown");
      riderIds.set(team.heelerId, names.get(team.heelerId) ?? "Unknown");
    });
    const riders = [...riderIds.entries()].sort((left, right) =>
      left[1].localeCompare(right[1], undefined, { sensitivity: "base" }),
    );
    const blocks = riders
      .map(([riderId, riderName]) => {
        const runs = teamsInGroup
          .filter(
            (team) => team.headerId === riderId || team.heelerId === riderId,
          )
          .map((team) => {
            const heading = team.headerId === riderId;
            const partnerId = heading ? team.heelerId : team.headerId;
            const partnerName = names.get(partnerId) ?? "Unknown";
            // Only the rider's own side counts as a free run — the partner
            // paid for their entry even when the other side runs free.
            const freeRun = Boolean(
              heading ? team.headerFreeRun : team.heelerFreeRun,
            );
            const teamNumber = team.originalTeamNumber ?? team.drawPosition;
            const handicap = teamHandicapTotal(
              team.headerId,
              team.heelerId,
              contestants,
            );
            const line = `Team ${teamNumber} · ${heading ? "Heading for" : "Heeling for"} ${escapeHtml(partnerName)} · HC ${handicap}${freeRun ? " · FREE RUN" : ""}`;
            return `<li class="${freeRun ? "free-run" : ""}">${line}</li>`;
          })
          .join("");
        return `<section class="rider">
      <h2>${escapeHtml(riderName)}</h2>
      <ul>${runs}</ul>
    </section>`;
      })
      .join("");
    return { blocks, riderCount: riders.length };
  };

  const groups = byRotation
    ? rotations.map((rotation) => ({
        title: `Rotation ${rotation}`,
        teams: included.filter((team) => team.rotation === rotation),
      }))
    : [{ title: "", teams: included }];
  let totalRiders = 0;
  const groupSections = groups
    .map(({ title, teams: groupTeams }, index) => {
      const { blocks, riderCount } = riderBlocksFor(groupTeams);
      totalRiders += riderCount;
      const heading = title
        ? `<h2 class="rotation-title">${escapeHtml(title)} <small>${riderCount} riders · ${groupTeams.length} teams</small></h2>`
        : "";
      return `<div class="rotation${index > 0 ? " page-break" : ""}">${heading}<div class="riders">${blocks || "<p>No teams in the draw.</p>"}</div></div>`;
    })
    .join("");
  const riders = { length: byRotation ? totalRiders : riderBlocksFor(included).riderCount };
  const headerCount = new Set(included.map((team) => team.headerId)).size;
  const heelerCount = new Set(included.map((team) => team.heelerId)).size;
  const freeRunCount = included.reduce(
    (total, team) =>
      total + Number(Boolean(team.headerFreeRun)) + Number(Boolean(team.heelerFreeRun)),
    0,
  );
  const summary = `<ul class="summary">
    <li><span>Headers</span><strong>${headerCount}</strong></li>
    <li><span>Heelers</span><strong>${heelerCount}</strong></li>
    <li><span>Teams</span><strong>${included.length}</strong></li>
    <li><span>Free runs</span><strong>${freeRunCount}</strong></li>
  </ul>`;

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(event.name)} - Rider Posting</title>
  <style>${reportShellStyles}
    .riders { margin-top: 14px; columns: 2; column-gap: 28px; }
    .rider { break-inside: avoid; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 1px solid #c9d1cc; }
    .rider h2 { margin: 0 0 4px; font-size: 16px; text-transform: uppercase; }
    .rider ul { margin: 0; padding-left: 18px; }
    .rider li { margin: 2px 0; }
    .rider li.free-run { font-weight: 700; }
    .rotation-title { margin: 16px 0 0; padding: 8px 12px; color: #fff; background: #285f46; border-radius: 6px; font-size: 18px; text-transform: uppercase; }
    .rotation-title small { margin-left: 10px; font-size: 11px; font-weight: 400; text-transform: none; opacity: .85; }
    .page-break { break-before: page; page-break-before: always; }
    .summary { display: flex; gap: 10px; margin: 14px 0 0; padding: 0; list-style: none; }
    .summary li { flex: 1; padding: 8px 12px; border: 1px solid #c9d1cc; border-radius: 6px; background: #f3f6f4; }
    .summary span { display: block; font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: #4a5a52; }
    .summary strong { font-size: 22px; }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>${escapeHtml(event.name)}</h1>
      <p>${escapeHtml(event.date)} · ${escapeHtml(event.location)}</p>
    </div>
    <strong>Rider Posting List${byRotation ? ` · ${rotations.length} rotations` : ""}</strong>
  </header>
  ${summary}
  ${groupSections}
  <footer><span>Destiny Ranch Arena · Post at the arena. Free runs are shown in bold.${byRotation ? " Each rotation prints on its own page." : ""}</span><span>${riders.length} riders · ${included.length} teams</span></footer>
</body>
</html>`;
}

export const reservedSpotsFileName = (eventName: string) =>
  reportFileName(eventName, "reserved-spots");

export function reservedSpotsHtml(
  event: ArenaEvent,
  contestants: Contestant[] = [],
) {
  const spots = event.reservedSpots ?? [];
  const byName = (left: ReservedSpot, right: ReservedSpot) =>
    left.name.localeCompare(right.name, undefined, { sensitivity: "base" });
  // "Both" riders appear on each side, matching the Headers/Heelers counters.
  const headers = spots.filter((spot) => spot.position !== "Heeler").sort(byName);
  const heelers = spots.filter((spot) => spot.position !== "Header").sort(byName);
  const contestantFor = (spot: ReservedSpot) =>
    (spot.contestantId &&
      contestants.find((item) => item.id === spot.contestantId)) ||
    contestants.find(
      (item) =>
        item.name.trim().toUpperCase() === spot.name.trim().toUpperCase(),
    );
  // Headers print their heading handicap; heelers print their heeling handicap.
  const handicapFor = (spot: ReservedSpot, side: "Header" | "Heeler") => {
    const contestant = contestantFor(spot);
    if (!contestant) return "";
    const value =
      side === "Header"
        ? contestant.headerHandicap
        : contestant.heelerHandicap;
    return Number.isFinite(value) && value > 0 ? String(value) : "";
  };
  const sideRows = (entries: ReservedSpot[], side: "Header" | "Heeler") =>
    entries
      .map(
        (spot, index) => `<tr>
        <td class="num">${index + 1}</td>
        <td class="name">${escapeHtml(spot.name)}${spot.position === "Both" ? ' <b class="both">BOTH</b>' : ""}</td>
        <td class="hc">${escapeHtml(handicapFor(spot, side))}</td>
        <td class="runs">${side === "Header" ? reservedHeaderRuns(spot) : reservedHeelerRuns(spot)}</td>
        <td class="phone">${escapeHtml(spot.phone || "")}</td>
        <td class="notes">${escapeHtml(spot.notes || "")}</td>
        <td class="check"></td>
      </tr>`,
      )
      .join("");
  const sideRuns = (entries: ReservedSpot[], side: "Header" | "Heeler") =>
    entries.reduce(
      (sum, spot) => sum + (side === "Header" ? reservedHeaderRuns(spot) : reservedHeelerRuns(spot)),
      0,
    );
  const sideTable = (
    title: string,
    entries: ReservedSpot[],
    side: "Header" | "Heeler",
  ) => `<div class="side">
      <h2>${title} (${entries.length} · ${sideRuns(entries, side)} runs)</h2>
      <table>
        <thead><tr><th>#</th><th>Rider</th><th>HC</th><th>Runs</th><th>Phone</th><th>Notes</th><th>Paid</th></tr></thead>
        <tbody>${sideRows(entries, side) || '<tr><td colspan="7">No reservations.</td></tr>'}</tbody>
      </table>
    </div>`;

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(event.name)} - Reserved Spots</title>
  <style>${reportShellStyles}
    @page { size: landscape; }
    .sides { display: flex; gap: 24px; margin-top: 14px; align-items: flex-start; }
    .side { flex: 1; }
    .side h2 { margin: 0 0 8px; padding-bottom: 4px; font-size: 16px; color: #285f46; border-bottom: 2px solid #285f46; }
    table { width: 100%; border-collapse: collapse; }
    th { padding: 6px; color: #fff; background: #285f46; border: 1px solid #285f46; font-size: 10px; text-align: left; text-transform: uppercase; }
    td { padding: 6px; border: 1px solid #9fa8a2; vertical-align: top; }
    .num { width: 8%; text-align: center; }
    .name { font-size: 14px; font-weight: 600; }
    .hc { width: 8%; text-align: center; font-size: 14px; font-weight: 700; }
    .runs { width: 8%; text-align: center; font-size: 14px; font-weight: 700; }
    .phone { width: 22%; white-space: nowrap; }
    .notes { font-size: 11px; color: #58645d; }
    .check { width: 10%; }
    .both { color: #285f46; font-size: 10px; }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>${escapeHtml(event.name)}</h1>
      <p>${escapeHtml(event.date)} · ${escapeHtml(event.location)}</p>
    </div>
    <strong>Reserved Spots — Will-Call List</strong>
  </header>
  <div class="sides">
    ${sideTable("Headers", headers, "Header")}
    ${sideTable("Heelers", heelers, "Heeler")}
  </div>
  <footer><span>Destiny Ranch Arena · Riders who called in or reserved online. Check off as they pay at the desk.</span><span>${spots.length} reserved · printed ${escapeHtml(new Date().toLocaleDateString())}</span></footer>
</body>
</html>`;
}
