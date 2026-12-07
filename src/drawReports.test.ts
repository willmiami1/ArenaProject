import { describe, expect, it } from "vitest";
import { defaultCompetitionSettings } from "./competition";
import {
  positionCheckFileName,
  positionCheckHtml,
  reservedSpotsHtml,
  riderPostingFileName,
  riderPostingHtml,
} from "./drawReports";
import {
  normalizeReservedRuns,
  reservedHeaderRuns,
  reservedHeelerRuns,
  reservedPositionForRuns,
  reservedRunTotals,
} from "./reservedRuns";
import type { ArenaEvent, Contestant, Team } from "./types";

const event: ArenaEvent = {
  ...defaultCompetitionSettings,
  id: "event-1",
  parentEventId: "meet-1",
  name: "Tuesday Roping",
  date: "2026-08-04",
  startTime: "18:00",
  location: "Destiny Ranch Arena",
  status: "Live",
  entryFee: 100,
};

const contestants: Contestant[] = [
  { id: "ada", name: "Ada <Header>", role: "Header", headerHandicap: 4, heelerHandicap: 0, photo: "", phone: "", hometown: "" },
  { id: "bo", name: "Bo & Heeler", role: "Heeler", headerHandicap: 0, heelerHandicap: 5, photo: "", phone: "", hometown: "" },
  { id: "cy", name: "Cy Both", role: "Both", headerHandicap: 3, heelerHandicap: 2, photo: "", phone: "", hometown: "" },
];

const team = (overrides: Partial<Team> = {}): Team => ({
  id: "team-1",
  eventId: event.id,
  headerId: "ada",
  heelerId: "bo",
  drawPosition: 1,
  status: "ready",
  rawTime: null,
  penalties: 0,
  notes: "",
  round: 1,
  checkedIn: true,
  scratched: false,
  generated: true,
  points: 0,
  ...overrides,
});

describe("position check report", () => {
  it("lists headers on one side and heelers on the other, alphabetically with entry counts", () => {
    const html = positionCheckHtml(
      event,
      [
        team({ id: "t1", drawPosition: 1 }),
        team({ id: "t2", drawPosition: 2, headerId: "cy", heelerId: "bo" }),
        team({ id: "t3", drawPosition: 3, headerId: "ada", heelerId: "cy" }),
        team({ id: "scratched", drawPosition: 4, scratched: true }),
        team({ id: "round2", drawPosition: 5, round: 2 }),
      ],
      contestants,
    );

    expect(html).toContain("Header / Heeler Position Check");
    expect(html).toContain("Headers (3 entries)");
    expect(html).toContain("Heelers (3 entries)");
    // Ada heads twice → one row with 2 entries
    expect(html).toContain('<td class="entries">2</td>');
    // Cy appears on both sides
    expect(html.match(/Cy Both/g)?.length).toBe(2);
    // scratched and round-2 teams excluded → Ada has 2 header entries, not 4
    expect(html).toContain("3 teams");
  });

  it("marks free-run entries and escapes names", () => {
    const html = positionCheckHtml(
      event,
      [team({ heelerFreeRun: true })],
      contestants,
    );

    expect(html).toContain("Bo &amp; Heeler <b class=\"fr\">FR</b>");
    expect(html).toContain("Ada &lt;Header&gt;");
    expect(html).not.toContain("Ada <Header>");
  });

  it("creates a safe downloadable file name", () => {
    expect(positionCheckFileName("Tuesday Roping #4")).toBe(
      "tuesday-roping-4-position-check.html",
    );
  });
});

describe("rider posting report", () => {
  it("lists riders alphabetically with team number, partner, and handicap total under each name", () => {
    const html = riderPostingHtml(
      event,
      [
        team({ id: "t1", drawPosition: 2, originalTeamNumber: 2 }),
        team({ id: "t2", drawPosition: 1, originalTeamNumber: 1, headerId: "cy", heelerId: "bo" }),
      ],
      contestants,
    );

    expect(html).toContain("Rider Posting List");
    const ada = html.indexOf("Ada &lt;Header&gt;");
    const bo = html.indexOf("<h2>Bo &amp; Heeler</h2>");
    const cy = html.indexOf("<h2>Cy Both</h2>");
    expect(ada).toBeGreaterThan(-1);
    expect(bo).toBeGreaterThan(ada);
    expect(cy).toBeGreaterThan(bo);
    // Ada heads team 2 with Bo, HC 4 + 5 = 9
    expect(html).toContain("Team 2 · Heading for Bo &amp; Heeler · HC 9");
    // Bo heels team 1 for Cy, HC 3 + 5 = 8
    expect(html).toContain("Team 1 · Heeling for Cy Both · HC 8");
    expect(html).toContain("3 riders · 2 teams");
  });

  it("bolds free runs only under the rider whose side runs free", () => {
    const html = riderPostingHtml(
      event,
      [
        team({ id: "free", drawPosition: 1, headerFreeRun: true }),
        team({ id: "paid", drawPosition: 2, headerId: "cy", heelerId: "bo" }),
      ],
      contestants,
    );

    expect(html).toContain('<li class="free-run">Team 1 · Heading for Bo &amp; Heeler · HC 9 · FREE RUN</li>');
    // Bo paid for his heeling entry — his side of the same team is not a free run.
    expect(html).toContain('<li class="">Team 1 · Heeling for Ada &lt;Header&gt; · HC 9</li>');
    expect(html).toContain('<li class="">Team 2 · Heading for Bo &amp; Heeler · HC 8</li>');
    expect(html).toContain(".rider li.free-run { font-weight: 700; }");
  });

  it("summarizes headers, heelers, teams and free runs at the top", () => {
    const html = riderPostingHtml(
      event,
      [
        team({ id: "t1", drawPosition: 1, headerFreeRun: true }),
        team({ id: "t2", drawPosition: 2, headerId: "cy", heelerId: "bo", heelerFreeRun: true }),
        team({ id: "t3", drawPosition: 3, headerId: "ada", heelerId: "cy" }),
      ],
      contestants,
    );

    const summaryStart = html.indexOf('<ul class="summary">');
    expect(summaryStart).toBeGreaterThan(-1);
    expect(summaryStart).toBeLessThan(html.indexOf('<div class="riders">'));
    expect(html).toContain("<li><span>Headers</span><strong>2</strong></li>");
    expect(html).toContain("<li><span>Heelers</span><strong>2</strong></li>");
    expect(html).toContain("<li><span>Teams</span><strong>3</strong></li>");
    expect(html).toContain("<li><span>Free runs</span><strong>2</strong></li>");
  });

  it("uses the original team number when the draw has been renumbered", () => {
    const html = riderPostingHtml(
      event,
      [team({ drawPosition: 9, originalTeamNumber: 4 })],
      contestants,
    );

    expect(html).toContain("Team 4 ·");
    expect(html).not.toContain("Team 9 ·");
  });

  it("prints each rotation as its own section when rotations are applied", () => {
    const html = riderPostingHtml(
      event,
      [
        team({ id: "t1", drawPosition: 1, rotation: 1 }),
        team({ id: "t2", drawPosition: 2, rotation: 2, headerId: "cy", heelerId: "bo" }),
      ],
      contestants,
    );

    expect(html).toContain("Rotation 1");
    expect(html).toContain("Rotation 2");
    expect(html).toContain("2 rotations");
    expect(html.match(/class="rotation page-break"/g)).toHaveLength(1);
    const rotationOne = html.slice(html.indexOf("Rotation 1"), html.indexOf("Rotation 2"));
    expect(rotationOne).toContain("Ada &lt;Header&gt;");
    expect(rotationOne).not.toContain("Cy Both");
  });

  it("creates a safe downloadable file name", () => {
    expect(riderPostingFileName("Tuesday Roping #4")).toBe(
      "tuesday-roping-4-rider-posting.html",
    );
  });
});

describe("reserved spots list", () => {
  it("prints each rider's handicap for the side they reserved", () => {
    const html = reservedSpotsHtml(
      {
        ...event,
        reservedSpots: [
          { id: "s1", name: "ADA <HEADER>", position: "Header", headerRuns: 4, heelerRuns: 0, source: "staff", createdAt: "" },
          { id: "s2", name: "Bo", position: "Heeler", headerRuns: 0, heelerRuns: 6, source: "online", contestantId: "bo", createdAt: "" },
          { id: "s3", name: "Cy Both", position: "Both", headerRuns: 3, heelerRuns: 2, source: "staff", createdAt: "" },
          { id: "s4", name: "Walk Up", position: "Header", source: "staff", createdAt: "" },
        ],
      },
      contestants,
    );
    const [headersSide, heelersSide] = html.split('<h2>Heelers');
    expect(headersSide).toContain("<td class=\"hc\">4</td>");
    expect(headersSide).toContain("<td class=\"hc\">3</td>");
    expect(headersSide).toContain("<td class=\"hc\"></td>");
    expect(heelersSide).toContain("<td class=\"hc\">5</td>");
    expect(heelersSide).toContain("<td class=\"hc\">2</td>");
    expect(html).toContain("<th>HC</th>");
    expect(html).toContain("<th>Runs</th>");
    // 4 + 3 + 2 (legacy spot defaults to the minimum) header runs; 6 + 2 heeler runs.
    expect(headersSide).toContain("<h2>Headers (3 · 9 runs)</h2>");
    expect(heelersSide).toContain(" (2 · 8 runs)</h2>");
    expect(heelersSide).toContain("<td class=\"runs\">6</td>");
  });
});

describe("reserved runs", () => {
  it("derives the position from the runs on each side", () => {
    expect(reservedPositionForRuns(2, 0)).toBe("Header");
    expect(reservedPositionForRuns(0, 5)).toBe("Heeler");
    expect(reservedPositionForRuns(2, 12)).toBe("Both");
    expect(reservedPositionForRuns(0, 0)).toBeNull();
  });

  it("caps stored runs at 12 and treats legacy spots as the minimum", () => {
    // A stored 1 is a valid round-robin spot, so it is kept as-is.
    expect(normalizeReservedRuns(1)).toBe(1);
    expect(normalizeReservedRuns(20)).toBe(12);
    expect(normalizeReservedRuns("x")).toBe(0);
    expect(reservedHeaderRuns({ position: "Both" })).toBe(2);
    expect(reservedHeelerRuns({ position: "Header" })).toBe(0);
    expect(
      reservedRunTotals([
        { id: "a", name: "A", position: "Header", headerRuns: 5, heelerRuns: 0, source: "staff", createdAt: "" },
        { id: "b", name: "B", position: "Both", source: "staff", createdAt: "" },
      ]),
    ).toEqual({ headerRuns: 7, heelerRuns: 2 });
  });
});
