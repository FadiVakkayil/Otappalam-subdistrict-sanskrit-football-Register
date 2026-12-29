import type {
  MatchStage,
  PublicMatchSummary,
  TournamentCategory,
} from "@/lib/types/database";

export interface BracketTeamInput {
  registrationId: string;
  schoolName: string;
  registrationNumber: string;
}

export interface GeneratedBracketMatch {
  client_key: string;
  round_number: number;
  round_label: string;
  match_number: number;
  bracket_position: number;
  match_stage: MatchStage;
  team_a_registration_id: string | null;
  team_a_name: string | null;
  team_b_registration_id: string | null;
  team_b_name: string | null;
  is_bye: boolean;
  winner_registration_id: string | null;
  winner_name: string | null;
  next_match_client_key: string | null;
  next_match_slot: "a" | "b" | null;
  loser_next_match_client_key: string | null;
  loser_next_match_slot: "a" | "b" | null;
}

export interface BracketSummaryMeta {
  teamCount: number;
  bracketSize: number;
  numByes: number;
  numRounds: number;
  hasThirdPlacePlayoff: boolean;
}

export function nextPowerOfTwo(n: number): number {
  if (n <= 1) return 1;
  return 2 ** Math.ceil(Math.log2(n));
}

export function getRoundLabel(teamsInRound: number, stage: MatchStage): string {
  if (stage === "third_place") return "Third Place Playoff";
  if (stage === "final" || teamsInRound === 2) return "Final";
  if (teamsInRound === 4) return "Semi-finals";
  if (teamsInRound === 8) return "Quarter-finals";
  return `Round of ${teamsInRound}`;
}

/**
 * Generates standard tournament seeding order for bracketSize (power of 2).
 * Example for 8: [1, 8, 4, 5, 2, 7, 3, 6].
 * Because n >= bracketSize / 2 + 1 for every n >= 2, seed i > n (BYE) always
 * pairs with seed (bracketSize + 1 - i) <= bracketSize / 2 <= n, guaranteeing
 * TWO BYEs NEVER MEET and BYEs are evenly distributed across both halves.
 */
export function buildSeedOrder(bracketSize: number): number[] {
  let seeds = [1];
  let currentSize = 1;
  while (currentSize < bracketSize) {
    currentSize *= 2;
    const next: number[] = [];
    for (const seed of seeds) {
      next.push(seed);
      next.push(currentSize + 1 - seed);
    }
    seeds = next;
  }
  return seeds;
}

export function computeBracketMeta(teamCount: number): BracketSummaryMeta {
  if (teamCount < 2) {
    return {
      teamCount,
      bracketSize: 0,
      numByes: 0,
      numRounds: 0,
      hasThirdPlacePlayoff: false,
    };
  }
  const bracketSize = nextPowerOfTwo(teamCount);
  const numRounds = Math.log2(bracketSize);
  return {
    teamCount,
    bracketSize,
    numByes: bracketSize - teamCount,
    numRounds,
    hasThirdPlacePlayoff: teamCount >= 4,
  };
}

/**
 * Cryptographically unbiased Fisher-Yates shuffle (works in both Node & browser).
 */
export function shuffleTeams<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    let j = 0;
    if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      // Rejection sampling avoids modulo bias
      const limit = Math.floor(0x100000000 / (i + 1)) * (i + 1);
      let val = 0;
      do {
        globalThis.crypto.getRandomValues(buf);
        val = buf[0];
      } while (val >= limit);
      j = val % (i + 1);
    } else {
      j = Math.floor(Math.random() * (i + 1));
    }
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Builds a complete single-elimination knockout bracket from ordered teams.
 * - Throws if fewer than 2 teams or duplicate registration IDs are provided.
 * - Automatically generates Round 1 BYEs and populates Round 2 slots in the preview.
 * - Adds a Third-Place Playoff match between Semi-final losers when teamCount >= 4.
 */
export function generateKnockoutBracket(
  teams: readonly BracketTeamInput[],
  options?: { shuffle?: boolean }
): { meta: BracketSummaryMeta; matches: GeneratedBracketMatch[] } {
  if (teams.length < 2) {
    throw new Error("At least 2 teams are required to generate a knockout bracket.");
  }

  const seenIds = new Set<string>();
  for (const t of teams) {
    if (seenIds.has(t.registrationId)) {
      throw new Error(`Duplicate team in bracket input: ${t.schoolName}`);
    }
    seenIds.add(t.registrationId);
  }

  const orderedTeams = options?.shuffle ? shuffleTeams(teams) : [...teams];
  const meta = computeBracketMeta(orderedTeams.length);
  const seedOrder = buildSeedOrder(meta.bracketSize);

  const byKey = new Map<string, GeneratedBracketMatch>();
  const matches: GeneratedBracketMatch[] = [];

  // Create matches round by round
  for (let round = 1; round <= meta.numRounds; round++) {
    const matchesInRound = meta.bracketSize / 2 ** round;
    const teamsInRound = matchesInRound * 2;
    const isFinal = round === meta.numRounds;
    const stage: MatchStage = isFinal ? "final" : "knockout";
    const roundLabel = getRoundLabel(teamsInRound, stage);

    for (let idx = 0; idx < matchesInRound; idx++) {
      const matchNumber = idx + 1;
      const clientKey = `r${round}_m${matchNumber}`;
      const nextRound = round + 1;
      const nextMatchNumber = Math.floor(idx / 2) + 1;
      const nextSlot: "a" | "b" = idx % 2 === 0 ? "a" : "b";

      const m: GeneratedBracketMatch = {
        client_key: clientKey,
        round_number: round,
        round_label: roundLabel,
        match_number: matchNumber,
        bracket_position: matchNumber,
        match_stage: stage,
        team_a_registration_id: null,
        team_a_name: null,
        team_b_registration_id: null,
        team_b_name: null,
        is_bye: false,
        winner_registration_id: null,
        winner_name: null,
        next_match_client_key: isFinal ? null : `r${nextRound}_m${nextMatchNumber}`,
        next_match_slot: isFinal ? null : nextSlot,
        loser_next_match_client_key: null,
        loser_next_match_slot: null,
      };
      matches.push(m);
      byKey.set(clientKey, m);
    }
  }

  // Wire Semi-final losers into 3rd-place playoff when teamCount >= 4
  if (meta.hasThirdPlacePlayoff) {
    const sfRound = meta.numRounds - 1;
    const thirdPlaceKey = "third_place_m1";
    const sf1 = byKey.get(`r${sfRound}_m1`);
    const sf2 = byKey.get(`r${sfRound}_m2`);
    if (sf1 && sf2) {
      sf1.loser_next_match_client_key = thirdPlaceKey;
      sf1.loser_next_match_slot = "a";
      sf2.loser_next_match_client_key = thirdPlaceKey;
      sf2.loser_next_match_slot = "b";

      const thirdPlace: GeneratedBracketMatch = {
        client_key: thirdPlaceKey,
        round_number: meta.numRounds,
        round_label: getRoundLabel(2, "third_place"),
        match_number: 1,
        bracket_position: 2,
        match_stage: "third_place",
        team_a_registration_id: null,
        team_a_name: null,
        team_b_registration_id: null,
        team_b_name: null,
        is_bye: false,
        winner_registration_id: null,
        winner_name: null,
        next_match_client_key: null,
        next_match_slot: null,
        loser_next_match_client_key: null,
        loser_next_match_slot: null,
      };
      matches.push(thirdPlace);
      byKey.set(thirdPlaceKey, thirdPlace);
    }
  }

  // Populate Round 1 from seeded slots
  const r1MatchCount = meta.bracketSize / 2;
  for (let idx = 0; idx < r1MatchCount; idx++) {
    const seedA = seedOrder[idx * 2];
    const seedB = seedOrder[idx * 2 + 1];
    const teamA = seedA <= orderedTeams.length ? orderedTeams[seedA - 1] : null;
    const teamB = seedB <= orderedTeams.length ? orderedTeams[seedB - 1] : null;

    if (!teamA && !teamB) {
      throw new Error("Bracket invariant violation: two BYEs paired together.");
    }

    const r1Match = byKey.get(`r1_m${idx + 1}`)!;
    r1Match.team_a_registration_id = teamA?.registrationId ?? null;
    r1Match.team_a_name = teamA?.schoolName ?? null;
    r1Match.team_b_registration_id = teamB?.registrationId ?? null;
    r1Match.team_b_name = teamB?.schoolName ?? null;

    if (!teamA || !teamB) {
      const present = (teamA ?? teamB)!;
      r1Match.is_bye = true;
      r1Match.winner_registration_id = present.registrationId;
      r1Match.winner_name = present.schoolName;

      // Preview propagation into Round 2
      if (r1Match.next_match_client_key && r1Match.next_match_slot) {
        const nextMatch = byKey.get(r1Match.next_match_client_key);
        if (nextMatch) {
          if (r1Match.next_match_slot === "a") {
            nextMatch.team_a_registration_id = present.registrationId;
            nextMatch.team_a_name = present.schoolName;
          } else {
            nextMatch.team_b_registration_id = present.registrationId;
            nextMatch.team_b_name = present.schoolName;
          }
        }
      }
    }
  }

  return { meta, matches };
}

/**
 * Swaps two teams in Round 1 and recomputes BYEs & Round 2 propagated preview cleanly.
 */
export function swapRoundOneTeams(
  matches: readonly GeneratedBracketMatch[],
  regIdA: string,
  regIdB: string
): GeneratedBracketMatch[] {
  if (regIdA === regIdB) return [...matches];

  const cloned: GeneratedBracketMatch[] = matches.map((m) => ({ ...m }));
  const byKey = new Map(cloned.map((m) => [m.client_key, m]));

  // Locate both teams inside Round 1
  type Ref = { match: GeneratedBracketMatch; slot: "a" | "b" };
  let refA: Ref | null = null;
  let refB: Ref | null = null;

  for (const m of cloned) {
    if (m.round_number !== 1) continue;
    if (m.team_a_registration_id === regIdA) refA = { match: m, slot: "a" };
    if (m.team_b_registration_id === regIdA) refA = { match: m, slot: "b" };
    if (m.team_a_registration_id === regIdB) refB = { match: m, slot: "a" };
    if (m.team_b_registration_id === regIdB) refB = { match: m, slot: "b" };
  }

  if (!refA || !refB) return cloned;

  const nameA = refA.slot === "a" ? refA.match.team_a_name : refA.match.team_b_name;
  const nameB = refB.slot === "a" ? refB.match.team_a_name : refB.match.team_b_name;

  if (refA.slot === "a") {
    refA.match.team_a_registration_id = regIdB;
    refA.match.team_a_name = nameB;
  } else {
    refA.match.team_b_registration_id = regIdB;
    refA.match.team_b_name = nameB;
  }

  if (refB.slot === "a") {
    refB.match.team_a_registration_id = regIdA;
    refB.match.team_a_name = nameA;
  } else {
    refB.match.team_b_registration_id = regIdA;
    refB.match.team_b_name = nameA;
  }

  // Clear Round 2 slots that came from Round 1 BYEs and re-propagate
  for (const m of cloned) {
    if (m.round_number === 2) {
      m.team_a_registration_id = null;
      m.team_a_name = null;
      m.team_b_registration_id = null;
      m.team_b_name = null;
    }
  }

  for (const m of cloned) {
    if (m.round_number !== 1) continue;
    const hasA = Boolean(m.team_a_registration_id);
    const hasB = Boolean(m.team_b_registration_id);
    if (hasA && hasB) {
      m.is_bye = false;
      m.winner_registration_id = null;
      m.winner_name = null;
    } else if (hasA || hasB) {
      m.is_bye = true;
      const winId = hasA ? m.team_a_registration_id : m.team_b_registration_id;
      const winName = hasA ? m.team_a_name : m.team_b_name;
      m.winner_registration_id = winId;
      m.winner_name = winName;

      if (m.next_match_client_key && m.next_match_slot) {
        const nextMatch = byKey.get(m.next_match_client_key);
        if (nextMatch) {
          if (m.next_match_slot === "a") {
            nextMatch.team_a_registration_id = winId;
            nextMatch.team_a_name = winName;
          } else {
            nextMatch.team_b_registration_id = winId;
            nextMatch.team_b_name = winName;
          }
        }
      }
    }
  }

  return cloned;
}

export interface PodiumStandings {
  category: TournamentCategory;
  champion: { registrationId: string; schoolName: string } | null;
  runnerUp: { registrationId: string; schoolName: string } | null;
  secondRunnerUp: { registrationId: string; schoolName: string } | null;
  hasThirdPlaceMatch: boolean;
  isComplete: boolean;
  issues: string[];
}

export function derivePodiumFromMatches(
  category: TournamentCategory,
  matches: readonly Pick<
    PublicMatchSummary,
    | "match_stage"
    | "round_number"
    | "status"
    | "team_a_registration_id"
    | "team_a_name"
    | "team_b_registration_id"
    | "team_b_name"
    | "winner_registration_id"
    | "winner_name"
  >[]
): PodiumStandings {
  const issues: string[] = [];
  if (matches.length === 0) {
    return {
      category,
      champion: null,
      runnerUp: null,
      secondRunnerUp: null,
      hasThirdPlaceMatch: false,
      isComplete: false,
      issues: ["No fixtures have been generated for this category yet."],
    };
  }

  const finalMatch = matches.find((m) => m.match_stage === "final");
  const thirdPlaceMatch = matches.find((m) => m.match_stage === "third_place");
  const incompleteNonBye = matches.filter(
    (m) => m.status !== "completed" && m.status !== "bye"
  );

  let champion: PodiumStandings["champion"] = null;
  let runnerUp: PodiumStandings["runnerUp"] = null;
  let secondRunnerUp: PodiumStandings["secondRunnerUp"] = null;

  if (!finalMatch) {
    issues.push("Final match is missing from the bracket.");
  } else if (finalMatch.status !== "completed" || !finalMatch.winner_registration_id) {
    issues.push("The Final match has not been completed yet.");
  } else {
    const winId = finalMatch.winner_registration_id;
    const isTeamA = winId === finalMatch.team_a_registration_id;
    champion = {
      registrationId: winId,
      schoolName:
        finalMatch.winner_name ??
        (isTeamA ? finalMatch.team_a_name : finalMatch.team_b_name) ??
        "Unknown",
    };
    const loseId = isTeamA
      ? finalMatch.team_b_registration_id
      : finalMatch.team_a_registration_id;
    const loseName = isTeamA ? finalMatch.team_b_name : finalMatch.team_a_name;
    if (loseId) {
      runnerUp = { registrationId: loseId, schoolName: loseName ?? "Unknown" };
    }
  }

  if (thirdPlaceMatch) {
    if (
      thirdPlaceMatch.status !== "completed" ||
      !thirdPlaceMatch.winner_registration_id
    ) {
      issues.push("The Third Place Playoff match has not been completed yet.");
    } else {
      secondRunnerUp = {
        registrationId: thirdPlaceMatch.winner_registration_id,
        schoolName:
          thirdPlaceMatch.winner_name ??
          (thirdPlaceMatch.winner_registration_id ===
          thirdPlaceMatch.team_a_registration_id
            ? thirdPlaceMatch.team_a_name
            : thirdPlaceMatch.team_b_name) ??
          "Unknown",
      };
    }
  } else if (finalMatch) {
    // 3-team tournament: non-BYE Semi-final loser is 3rd place
    const sfRound = finalMatch.round_number - 1;
    if (sfRound >= 1) {
      const sfMatches = matches.filter(
        (m) =>
          m.round_number === sfRound &&
          m.match_stage === "knockout" &&
          m.status === "completed" &&
          m.winner_registration_id
      );
      if (sfMatches.length === 1) {
        const sf = sfMatches[0];
        const loserId =
          sf.winner_registration_id === sf.team_a_registration_id
            ? sf.team_b_registration_id
            : sf.team_a_registration_id;
        const loserName =
          sf.winner_registration_id === sf.team_a_registration_id
            ? sf.team_b_name
            : sf.team_a_name;
        if (loserId) {
          secondRunnerUp = {
            registrationId: loserId,
            schoolName: loserName ?? "Unknown",
          };
        }
      }
    }
  }

  if (incompleteNonBye.length > 0 && issues.length === 0) {
    issues.push(
      `${incompleteNonBye.length} match(es) are still pending completion.`
    );
  }

  return {
    category,
    champion,
    runnerUp,
    secondRunnerUp,
    hasThirdPlaceMatch: Boolean(thirdPlaceMatch),
    isComplete:
      Boolean(champion) &&
      Boolean(runnerUp) &&
      (!thirdPlaceMatch || Boolean(secondRunnerUp)) &&
      incompleteNonBye.length === 0,
    issues,
  };
}
