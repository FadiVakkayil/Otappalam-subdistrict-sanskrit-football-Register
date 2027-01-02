import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { generateKnockoutBracket } from "@/lib/tournament/knockout";
import {
  buildFixturePdf,
  type FixturePdfMatch,
} from "@/lib/tournament/fixture-pdf";

function toPdfMatches(
  category: "UP" | "HS",
  teamCount: number
): FixturePdfMatch[] {
  const teams = Array.from({ length: teamCount }, (_, i) => ({
    registrationId: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    schoolName: `Sample School ${i + 1}`,
    registrationNumber: `SFT-2026-${category}-${String(i + 1).padStart(4, "0")}`,
  }));
  const { matches } = generateKnockoutBracket(teams, { shuffle: false });
  const idMap = new Map(matches.map((m) => [m.client_key, `id-${m.client_key}`]));
  return matches.map((m) => ({
    id: idMap.get(m.client_key)!,
    category,
    round_number: m.round_number,
    round_label: m.round_label,
    match_number: m.match_number,
    bracket_position: m.bracket_position,
    match_stage: m.match_stage,
    status: m.is_bye ? "bye" : "scheduled",
    team_a_registration_id: m.team_a_registration_id,
    team_a_name: m.team_a_name,
    team_b_registration_id: m.team_b_registration_id,
    team_b_name: m.team_b_name,
    team_a_score: 0,
    team_b_score: 0,
    team_a_penalties: null,
    team_b_penalties: null,
    winner_registration_id: m.winner_registration_id,
    winner_name: m.winner_name,
    next_match_id: m.next_match_client_key
      ? idMap.get(m.next_match_client_key) ?? null
      : null,
    next_match_slot: m.next_match_slot,
    loser_next_match_id: m.loser_next_match_client_key
      ? idMap.get(m.loser_next_match_client_key) ?? null
      : null,
    loser_next_match_slot: m.loser_next_match_slot,
  }));
}

describe("Fixture PDF Generator", () => {
  it("generates a 2-page PDF for a 12-team UP bracket with 9:00 AM start time", async () => {
    const bytes = await buildFixturePdf({
      category: "UP",
      tournamentName: "Sanskrit Football Tournament",
      tournamentYear: 2026,
      matches: toPdfMatches("UP", 12),
    });
    expect(bytes.length).toBeGreaterThan(2000);
    expect(Buffer.from(bytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");

    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(2);
  });

  it("generates a 2-page PDF for a 6-team HS bracket with no error", async () => {
    const bytes = await buildFixturePdf({
      category: "HS",
      tournamentName: "Sanskrit Football Tournament",
      tournamentYear: 2026,
      matches: toPdfMatches("HS", 6),
    });
    expect(bytes.length).toBeGreaterThan(2000);
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(2);
  });

  it("keeps even a 23-team UP bracket strictly on 2 pages (diagram + table)", async () => {
    const bytes = await buildFixturePdf({
      category: "UP",
      tournamentName: "Sanskrit Football Tournament",
      tournamentYear: 2026,
      matches: toPdfMatches("UP", 23),
    });
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(2);
  });
});
