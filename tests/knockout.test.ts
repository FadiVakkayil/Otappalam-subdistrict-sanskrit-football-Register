import { describe, expect, it } from "vitest";
import {
  buildSeedOrder,
  computeBracketMeta,
  derivePodiumFromMatches,
  generateKnockoutBracket,
  nextPowerOfTwo,
  swapRoundOneTeams,
  type BracketTeamInput,
} from "@/lib/tournament/knockout";
import type { PublicMatchSummary } from "@/lib/types/database";

function makeTeams(count: number): BracketTeamInput[] {
  return Array.from({ length: count }, (_, i) => ({
    registrationId: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    schoolName: `School ${i + 1}`,
    registrationNumber: `SFT-2026-UP-${String(i + 1).padStart(4, "0")}`,
  }));
}

describe("Knockout Bracket Algorithm", () => {
  it("computes power of two accurately", () => {
    expect(nextPowerOfTwo(2)).toBe(2);
    expect(nextPowerOfTwo(3)).toBe(4);
    expect(nextPowerOfTwo(5)).toBe(8);
    expect(nextPowerOfTwo(10)).toBe(16);
    expect(nextPowerOfTwo(16)).toBe(16);
    expect(nextPowerOfTwo(23)).toBe(32);
    expect(nextPowerOfTwo(32)).toBe(32);
  });

  it("rejects fewer than 2 teams and duplicate teams", () => {
    expect(() => generateKnockoutBracket(makeTeams(0))).toThrow();
    expect(() => generateKnockoutBracket(makeTeams(1))).toThrow();
    const dup = makeTeams(2);
    expect(() => generateKnockoutBracket([dup[0], dup[0]])).toThrow(/Duplicate/);
  });

  it("produces balanced seed ordering with no duplicates", () => {
    for (const size of [2, 4, 8, 16, 32]) {
      const order = buildSeedOrder(size);
      expect(order).toHaveLength(size);
      expect(new Set(order).size).toBe(size);
      // Seed 1 and seed 2 sit in opposite halves for size >= 4
      if (size >= 4) {
        const half = size / 2;
        const pos1 = order.indexOf(1);
        const pos2 = order.indexOf(2);
        expect(pos1 < half).not.toBe(pos2 < half);
      }
    }
  });

  it("satisfies every knockout invariant across sizes 2..32 (including 10 HS and 23 UP)", () => {
    const sizes = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 16, 19, 23, 32];
    for (const n of sizes) {
      const teams = makeTeams(n);
      const { meta, matches } = generateKnockoutBracket(teams, { shuffle: true });

      expect(meta.teamCount).toBe(n);
      expect(meta.bracketSize).toBe(nextPowerOfTwo(n));
      expect(meta.numByes).toBe(meta.bracketSize - n);
      expect(meta.hasThirdPlacePlayoff).toBe(n >= 4);

      const r1 = matches.filter((m) => m.round_number === 1);
      expect(r1).toHaveLength(meta.bracketSize / 2);

      // No double-BYE matches; every real team appears EXACTLY ONCE in Round 1
      const seenR1Teams = new Set<string>();
      let byeCount = 0;
      for (const m of r1) {
        expect(Boolean(m.team_a_registration_id || m.team_b_registration_id)).toBe(true);
        if (m.team_a_registration_id) {
          expect(seenR1Teams.has(m.team_a_registration_id)).toBe(false);
          seenR1Teams.add(m.team_a_registration_id);
        }
        if (m.team_b_registration_id) {
          expect(seenR1Teams.has(m.team_b_registration_id)).toBe(false);
          seenR1Teams.add(m.team_b_registration_id);
        }
        if (m.is_bye) {
          byeCount += 1;
          expect(m.winner_registration_id).toBeTruthy();
          // Verify BYE winner auto-advanced into Round 2 if Round 2 exists
          if (m.next_match_client_key) {
            const next = matches.find((nm) => nm.client_key === m.next_match_client_key);
            expect(next).toBeDefined();
            const advanced =
              m.next_match_slot === "a"
                ? next?.team_a_registration_id
                : next?.team_b_registration_id;
            expect(advanced).toBe(m.winner_registration_id);
          }
        }
      }

      expect(seenR1Teams.size).toBe(n);
      expect(byeCount).toBe(meta.numByes);

      // Verify Final exists exactly once
      const finals = matches.filter((m) => m.match_stage === "final");
      expect(finals).toHaveLength(1);

      // Verify Third-Place Playoff exists iff n >= 4 and both SF losers wire into it
      const thirds = matches.filter((m) => m.match_stage === "third_place");
      expect(thirds).toHaveLength(n >= 4 ? 1 : 0);
      if (n >= 4) {
        const wired = matches.filter(
          (m) => m.loser_next_match_client_key === thirds[0].client_key
        );
        expect(wired).toHaveLength(2);
      }
    }
  });

  it("swaps two Round 1 teams and recomputes BYE auto-advancement cleanly", () => {
    const teams = makeTeams(5);
    const { matches } = generateKnockoutBracket(teams, { shuffle: false });
    const t1 = teams[0].registrationId; // has a BYE in bracket of 8
    const t4 = teams[3].registrationId; // plays in Round 1

    const swapped = swapRoundOneTeams(matches, t1, t4);
    const r2Slots = swapped
      .filter((m) => m.round_number === 2)
      .flatMap((m) => [m.team_a_registration_id, m.team_b_registration_id])
      .filter(Boolean);

    expect(r2Slots).toContain(t4);
    expect(r2Slots).not.toContain(t1);
  });

  it("derives podium correctly and flags incomplete finals", () => {
    const teams = makeTeams(4);
    const baseMatches: PublicMatchSummary[] = [
      {
        id: "sf1",
        round_number: 1,
        round_label: "Semi-finals",
        match_number: 1,
        bracket_position: 1,
        match_stage: "knockout",
        status: "completed",
        team_a_registration_id: teams[0].registrationId,
        team_a_name: teams[0].schoolName,
        team_b_registration_id: teams[1].registrationId,
        team_b_name: teams[1].schoolName,
        team_a_score: 2,
        team_b_score: 0,
        team_a_penalties: null,
        team_b_penalties: null,
        winner_registration_id: teams[0].registrationId,
        winner_name: teams[0].schoolName,
        next_match_id: "final",
        next_match_slot: "a",
      },
      {
        id: "sf2",
        round_number: 1,
        round_label: "Semi-finals",
        match_number: 2,
        bracket_position: 2,
        match_stage: "knockout",
        status: "completed",
        team_a_registration_id: teams[2].registrationId,
        team_a_name: teams[2].schoolName,
        team_b_registration_id: teams[3].registrationId,
        team_b_name: teams[3].schoolName,
        team_a_score: 1,
        team_b_score: 3,
        team_a_penalties: null,
        team_b_penalties: null,
        winner_registration_id: teams[3].registrationId,
        winner_name: teams[3].schoolName,
        next_match_id: "final",
        next_match_slot: "b",
      },
      {
        id: "final",
        round_number: 2,
        round_label: "Final",
        match_number: 1,
        bracket_position: 1,
        match_stage: "final",
        status: "completed",
        team_a_registration_id: teams[0].registrationId,
        team_a_name: teams[0].schoolName,
        team_b_registration_id: teams[3].registrationId,
        team_b_name: teams[3].schoolName,
        team_a_score: 1,
        team_b_score: 1,
        team_a_penalties: 5,
        team_b_penalties: 4,
        winner_registration_id: teams[0].registrationId,
        winner_name: teams[0].schoolName,
        next_match_id: null,
        next_match_slot: null,
      },
      {
        id: "third",
        round_number: 2,
        round_label: "Third Place Playoff",
        match_number: 1,
        bracket_position: 2,
        match_stage: "third_place",
        status: "scheduled",
        team_a_registration_id: teams[1].registrationId,
        team_a_name: teams[1].schoolName,
        team_b_registration_id: teams[2].registrationId,
        team_b_name: teams[2].schoolName,
        team_a_score: 0,
        team_b_score: 0,
        team_a_penalties: null,
        team_b_penalties: null,
        winner_registration_id: null,
        winner_name: null,
        next_match_id: null,
        next_match_slot: null,
      },
    ];

    const incomplete = derivePodiumFromMatches("UP", baseMatches);
    expect(incomplete.isComplete).toBe(false);
    expect(incomplete.champion?.schoolName).toBe("School 1");
    expect(incomplete.runnerUp?.schoolName).toBe("School 4");
    expect(incomplete.secondRunnerUp).toBeNull();

    const completedMatches = baseMatches.map((m) =>
      m.id === "third"
        ? {
            ...m,
            status: "completed" as const,
            team_a_score: 2,
            team_b_score: 1,
            winner_registration_id: teams[1].registrationId,
            winner_name: teams[1].schoolName,
          }
        : m
    );
    const done = derivePodiumFromMatches("UP", completedMatches);
    expect(done.isComplete).toBe(true);
    expect(done.secondRunnerUp?.schoolName).toBe("School 2");
  });

  it("handles 2-team and 3-team meta cleanly", () => {
    expect(computeBracketMeta(2).hasThirdPlacePlayoff).toBe(false);
    expect(computeBracketMeta(3).hasThirdPlacePlayoff).toBe(false);
    expect(computeBracketMeta(4).hasThirdPlacePlayoff).toBe(true);
  });
});
