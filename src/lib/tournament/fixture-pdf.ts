import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { MatchStage, MatchStatus, TournamentCategory } from "@/lib/types/database";

export interface FixturePdfMatch {
  id: string;
  category: TournamentCategory;
  round_number: number;
  round_label: string;
  match_number: number;
  bracket_position: number;
  match_stage: MatchStage;
  status: MatchStatus;
  team_a_registration_id: string | null;
  team_a_name: string | null;
  team_b_registration_id: string | null;
  team_b_name: string | null;
  team_a_score: number;
  team_b_score: number;
  team_a_penalties: number | null;
  team_b_penalties: number | null;
  winner_registration_id: string | null;
  winner_name: string | null;
  next_match_id?: string | null;
  next_match_slot?: "a" | "b" | null;
  loser_next_match_id?: string | null;
  loser_next_match_slot?: "a" | "b" | null;
}

export interface FixturePdfOptions {
  category: TournamentCategory;
  tournamentName: string;
  tournamentYear: number;
  matches: FixturePdfMatch[];
}

const COLORS = {
  primary: rgb(0.145, 0.537, 0.91), // #2589E8
  primaryDark: rgb(0.09, 0.369, 0.659), // #175EA8
  primaryTint: rgb(0.918, 0.961, 1.0), // #EAF5FF
  primarySoft: rgb(0.812, 0.89, 0.969), // #CFE3F7
  ink: rgb(0.082, 0.169, 0.271), // #152B45
  inkSecondary: rgb(0.36, 0.439, 0.533), // #5C7088
  muted: rgb(0.55, 0.63, 0.71),
  white: rgb(1, 1, 1),
  surfaceSubtle: rgb(0.965, 0.98, 0.996),
  line: rgb(0.75, 0.825, 0.9),
  connector: rgb(0.45, 0.61, 0.78),
  success: rgb(0.086, 0.639, 0.416), // #16A36A
  successTint: rgb(0.905, 0.976, 0.945),
  amber: rgb(0.851, 0.467, 0.024), // #D97706
  amberTint: rgb(1.0, 0.969, 0.902),
  amberBorder: rgb(0.945, 0.757, 0.455),
};

const PAGE_W = 841.89; // A4 Landscape width (pt)
const PAGE_H = 595.28; // A4 Landscape height (pt)
const MARGIN_X = 28;

/**
 * Ensures text uses WinAnsi-safe characters so pdf-lib standard fonts never throw.
 */
function safeText(input: string | null | undefined): string {
  if (!input) return "";
  return input
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, "|")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "")
    .trim();
}

function fitText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number
): string {
  const clean = safeText(text);
  if (!clean) return "";
  if (font.widthOfTextAtSize(clean, size) <= maxWidth) return clean;
  const ellipsis = "...";
  let low = 0;
  let high = clean.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const candidate = clean.slice(0, mid).trimEnd() + ellipsis;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  return low > 0 ? clean.slice(0, low).trimEnd() + ellipsis : ellipsis;
}

function getShortCode(m: FixturePdfMatch, maxRound: number): string {
  if (m.match_stage === "final") return "FINAL";
  if (m.match_stage === "third_place") return "3RD";
  const roundsRemaining = maxRound - m.round_number;
  if (roundsRemaining === 1) return `SF-${m.match_number}`;
  if (roundsRemaining === 2) return `QF-${m.match_number}`;
  return `R${m.round_number}-M${m.match_number}`;
}

function getRoundShortLabel(m: FixturePdfMatch, maxRound: number): string {
  if (m.match_stage === "final") return "Final";
  if (m.match_stage === "third_place") return "3rd Place Playoff";
  const roundsRemaining = maxRound - m.round_number;
  if (roundsRemaining === 1) return "Semi-final";
  if (roundsRemaining === 2) return "Quarter-final";
  return m.round_label;
}

function drawHeaderBanner(
  page: PDFPage,
  fonts: { regular: PDFFont; bold: PDFFont },
  opts: FixturePdfOptions,
  subtitle: string
) {
  const bannerH = 54;
  const bannerY = PAGE_H - 18 - bannerH;
  const bannerW = PAGE_W - MARGIN_X * 2;

  page.drawRectangle({
    x: MARGIN_X,
    y: bannerY,
    width: bannerW,
    height: bannerH,
    color: COLORS.primary,
  });

  // Accent strip on left
  page.drawRectangle({
    x: MARGIN_X,
    y: bannerY,
    width: 6,
    height: bannerH,
    color: COLORS.ink,
  });

  const title = safeText(`${opts.tournamentName} ${opts.tournamentYear}`);
  page.drawText(fitText(title, fonts.bold, 16, 420), {
    x: MARGIN_X + 18,
    y: bannerY + 30,
    size: 16,
    font: fonts.bold,
    color: COLORS.white,
  });

  page.drawText(
    fitText(
      `Conducted by Sanskrit Teachers Association  |  ${subtitle}`,
      fonts.regular,
      8.5,
      460
    ),
    {
      x: MARGIN_X + 18,
      y: bannerY + 13,
      size: 8.5,
      font: fonts.regular,
      color: COLORS.primaryTint,
    }
  );

  // Right-side section pill — UP includes 9:00 AM; HS strictly omits time!
  const pillText =
    opts.category === "UP"
      ? "UPPER PRIMARY  |  STARTS AT 9:00 AM"
      : "HIGH SCHOOL SECTION";
  const pillW = fonts.bold.widthOfTextAtSize(pillText, 9.5) + 28;
  const pillH = 26;
  const pillX = MARGIN_X + bannerW - pillW - 14;
  const pillY = bannerY + (bannerH - pillH) / 2;

  page.drawRectangle({
    x: pillX,
    y: pillY,
    width: pillW,
    height: pillH,
    color: COLORS.white,
    borderColor: COLORS.primarySoft,
    borderWidth: 1,
  });

  page.drawText(pillText, {
    x: pillX + 14,
    y: pillY + 9,
    size: 9.5,
    font: fonts.bold,
    color: opts.category === "UP" ? COLORS.primaryDark : COLORS.ink,
  });

  return bannerY;
}

function drawFooter(
  page: PDFPage,
  fonts: { regular: PDFFont; bold: PDFFont },
  leftText: string,
  pageIndex: number,
  totalPages: number
) {
  const y = 16;
  page.drawLine({
    start: { x: MARGIN_X, y: y + 12 },
    end: { x: PAGE_W - MARGIN_X, y: y + 12 },
    thickness: 0.6,
    color: COLORS.line,
  });
  page.drawText(safeText(leftText), {
    x: MARGIN_X,
    y,
    size: 7,
    font: fonts.regular,
    color: COLORS.inkSecondary,
  });
  const right = `Page ${pageIndex} of ${totalPages}`;
  page.drawText(right, {
    x: PAGE_W - MARGIN_X - fonts.bold.widthOfTextAtSize(right, 7),
    y,
    size: 7,
    font: fonts.bold,
    color: COLORS.inkSecondary,
  });
}

export async function buildFixturePdf(
  options: FixturePdfOptions
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fonts = { regular, bold };

  const allMatches = [...options.matches];
  const thirdPlaceMatch =
    allMatches.find((m) => m.match_stage === "third_place") ?? null;
  const mainMatches = allMatches.filter((m) => m.match_stage !== "third_place");

  const roundNumbers = Array.from(
    new Set(mainMatches.map((m) => m.round_number))
  ).sort((a, b) => a - b);
  const maxRound = roundNumbers[roundNumbers.length - 1] ?? 1;

  const byRound = new Map<number, FixturePdfMatch[]>();
  for (const r of roundNumbers) {
    byRound.set(
      r,
      mainMatches
        .filter((m) => m.round_number === r)
        .sort((a, b) => a.bracket_position - b.bracket_position)
    );
  }

  // Build lookup maps for clear feeder labels
  const winnerFeeders = new Map<string, { a?: FixturePdfMatch; b?: FixturePdfMatch }>();
  const loserFeeders = new Map<string, { a?: FixturePdfMatch; b?: FixturePdfMatch }>();

  for (const m of allMatches) {
    if (m.next_match_id && m.next_match_slot) {
      const cur = winnerFeeders.get(m.next_match_id) ?? {};
      cur[m.next_match_slot] = m;
      winnerFeeders.set(m.next_match_id, cur);
    }
    if (m.loser_next_match_id && m.loser_next_match_slot) {
      const cur = loserFeeders.get(m.loser_next_match_id) ?? {};
      cur[m.loser_next_match_slot] = m;
      loserFeeders.set(m.loser_next_match_id, cur);
    }
  }

  function resolveSlotLabel(
    match: FixturePdfMatch,
    side: "a" | "b"
  ): { text: string; isPlaceholder: boolean; isBye: boolean; isWinner: boolean } {
    const regId =
      side === "a" ? match.team_a_registration_id : match.team_b_registration_id;
    const name = side === "a" ? match.team_a_name : match.team_b_name;
    if (regId && name) {
      return {
        text: safeText(name),
        isPlaceholder: false,
        isBye: false,
        isWinner: match.winner_registration_id === regId,
      };
    }
    if (match.status === "bye") {
      return { text: "BYE", isPlaceholder: true, isBye: true, isWinner: false };
    }
    if (match.match_stage === "third_place") {
      const feeder = loserFeeders.get(match.id)?.[side];
      const fallback = side === "a" ? "SF-1" : "SF-2";
      const code = feeder ? getShortCode(feeder, maxRound) : fallback;
      return {
        text: `Loser of ${code}`,
        isPlaceholder: true,
        isBye: false,
        isWinner: false,
      };
    }
    const feeder = winnerFeeders.get(match.id)?.[side];
    if (feeder) {
      return {
        text: `Winner of ${getShortCode(feeder, maxRound)}`,
        isPlaceholder: true,
        isBye: false,
        isWinner: false,
      };
    }
    if (match.round_number > 1) {
      const prevRound = byRound.get(match.round_number - 1) ?? [];
      const fallbackFeeder =
        prevRound[(match.match_number - 1) * 2 + (side === "a" ? 0 : 1)];
      if (fallbackFeeder) {
        return {
          text: `Winner of ${getShortCode(fallbackFeeder, maxRound)}`,
          isPlaceholder: true,
          isBye: false,
          isWinner: false,
        };
      }
    }
    return { text: "TBD", isPlaceholder: true, isBye: false, isWinner: false };
  }

  // Stats for summary bar
  const r1Matches = byRound.get(roundNumbers[0] ?? 1) ?? [];
  const byeCount = r1Matches.filter((m) => m.status === "bye").length;
  const playableCount = allMatches.filter((m) => m.status !== "bye").length;
  const r1TeamCount = r1Matches.reduce(
    (sum, m) =>
      sum +
      (m.team_a_registration_id ? 1 : 0) +
      (m.team_b_registration_id ? 1 : 0),
    0
  );
  const bracketSlots = r1Matches.length * 2;
  const categoryLabel =
    options.category === "UP"
      ? "Upper Primary (Classes 5, 6 & 7)"
      : "High School (Classes 8, 9 & 10)";

  // ========================================================================
  // PAGE 1: VISUAL KNOCKOUT BRACKET TREE (SF1 & SF2 -> FINAL; 3RD SEPARATE!)
  // ========================================================================
  const page1 = pdfDoc.addPage([PAGE_W, PAGE_H]);
  const bannerY = drawHeaderBanner(
    page1,
    fonts,
    options,
    `${categoryLabel} - Visual Knockout Bracket`
  );

  // Summary strip below header
  const summaryY = bannerY - 22;
  const summaryText = [
    `${r1TeamCount} Teams`,
    `${bracketSlots}-Slot Bracket`,
    byeCount > 0 ? `${byeCount} BYE${byeCount > 1 ? "s" : ""}` : "No BYEs",
    `${playableCount} Match${playableCount === 1 ? "" : "es"} to Play`,
    thirdPlaceMatch ? "Includes 3rd Place Playoff" : null,
  ]
    .filter(Boolean)
    .join("   |   ");

  page1.drawRectangle({
    x: MARGIN_X,
    y: summaryY,
    width: PAGE_W - MARGIN_X * 2,
    height: 18,
    color: COLORS.primaryTint,
    borderColor: COLORS.primarySoft,
    borderWidth: 0.75,
  });
  page1.drawText(summaryText, {
    x: MARGIN_X + 10,
    y: summaryY + 5.5,
    size: 7.5,
    font: bold,
    color: COLORS.ink,
  });

  if (options.category === "UP") {
    const startNote = "Start Time: 9:00 AM";
    page1.drawText(startNote, {
      x: PAGE_W - MARGIN_X - 10 - bold.widthOfTextAtSize(startNote, 7.5),
      y: summaryY + 5.5,
      size: 7.5,
      font: bold,
      color: COLORS.primaryDark,
    });
  }

  // Reserve bottom band for clearly separated 3rd Place Playoff box
  const thirdBandH = thirdPlaceMatch ? 72 : 0;
  const treeTopY = summaryY - 28; // space for round header pills
  const treeBottomY = 40 + (thirdPlaceMatch ? thirdBandH + 10 : 0);
  const treeH = treeTopY - treeBottomY;

  const numCols = Math.max(1, roundNumbers.length);
  const usableW = PAGE_W - MARGIN_X * 2;
  const colGap = numCols >= 5 ? 16 : numCols === 4 ? 22 : 30;
  const colW = (usableW - colGap * (numCols - 1)) / numCols;

  // Dynamic box height based on Round 1 count so 4..32-team brackets all fit crisply
  const maxMatchesInCol = Math.max(1, r1Matches.length);
  const baseSlotH = treeH / maxMatchesInCol;
  const boxH = Math.min(56, Math.max(20, baseSlotH - (maxMatchesInCol >= 12 ? 3 : 6)));
  const headerStripH = boxH <= 24 ? 7 : boxH <= 32 ? 9.5 : 11.5;
  const rowH = (boxH - headerStripH) / 2;
  const nameFontSize = boxH <= 22 ? 5.2 : boxH <= 30 ? 6.2 : boxH <= 40 ? 7.0 : 7.8;
  const codeFontSize = boxH <= 24 ? 5.0 : 6.0;
  const scoreColW = boxH <= 24 ? 18 : 24;

  const centerYsByCol: number[][] = [];

  roundNumbers.forEach((roundNum, colIdx) => {
    const colMatches = byRound.get(roundNum) ?? [];
    const colX = MARGIN_X + colIdx * (colW + colGap);
    const roundLabel =
      colMatches[0]?.match_stage === "final"
        ? "FINAL"
        : (colMatches[0]?.round_label || `Round ${roundNum}`).toUpperCase();

    // Round Column Header Pill
    page1.drawRectangle({
      x: colX,
      y: treeTopY + 6,
      width: colW,
      height: 16,
      color: colIdx === numCols - 1 ? COLORS.primary : COLORS.ink,
    });
    const lblW = bold.widthOfTextAtSize(roundLabel, 7.2);
    page1.drawText(roundLabel, {
      x: colX + (colW - lblW) / 2,
      y: treeTopY + 11,
      size: 7.2,
      font: bold,
      color: COLORS.white,
    });

    const slotH = treeH / Math.max(1, colMatches.length);
    const centers: number[] = [];

    colMatches.forEach((match, idx) => {
      const centerY = treeTopY - slotH * (idx + 0.5);
      const boxY = centerY - boxH / 2;
      centers.push(centerY);

      const isFinal = match.match_stage === "final";
      const isBye = match.status === "bye";
      const code = getShortCode(match, maxRound);

      // Match card frame
      page1.drawRectangle({
        x: colX,
        y: boxY,
        width: colW,
        height: boxH,
        color: isBye ? COLORS.surfaceSubtle : COLORS.white,
        borderColor: isFinal ? COLORS.primary : isBye ? COLORS.amberBorder : COLORS.line,
        borderWidth: isFinal ? 1.4 : 0.8,
      });

      // Match header strip
      page1.drawRectangle({
        x: colX,
        y: boxY + boxH - headerStripH,
        width: colW,
        height: headerStripH,
        color: isFinal
          ? COLORS.primaryTint
          : isBye
            ? COLORS.amberTint
            : COLORS.surfaceSubtle,
      });
      page1.drawText(
        isFinal ? "FINAL MATCH" : code,
        {
          x: colX + 4,
          y: boxY + boxH - headerStripH + (headerStripH - codeFontSize) / 2 + 0.5,
          size: codeFontSize,
          font: bold,
          color: isFinal ? COLORS.primaryDark : isBye ? COLORS.amber : COLORS.inkSecondary,
        }
      );

      if (isBye) {
        const tag = "BYE - ADV";
        page1.drawText(tag, {
          x: colX + colW - bold.widthOfTextAtSize(tag, codeFontSize) - 4,
          y: boxY + boxH - headerStripH + (headerStripH - codeFontSize) / 2 + 0.5,
          size: codeFontSize,
          font: bold,
          color: COLORS.amber,
        });
      } else if (match.status === "completed") {
        const tag = "DONE";
        page1.drawText(tag, {
          x: colX + colW - bold.widthOfTextAtSize(tag, codeFontSize) - 4,
          y: boxY + boxH - headerStripH + (headerStripH - codeFontSize) / 2 + 0.5,
          size: codeFontSize,
          font: bold,
          color: COLORS.success,
        });
      }

      // Row divider between Team A and Team B
      page1.drawLine({
        start: { x: colX, y: boxY + rowH },
        end: { x: colX + colW, y: boxY + rowH },
        thickness: 0.5,
        color: COLORS.line,
      });

      // Score box divider (only on non-BYE matches)
      if (!isBye) {
        page1.drawLine({
          start: { x: colX + colW - scoreColW, y: boxY },
          end: { x: colX + colW - scoreColW, y: boxY + rowH * 2 },
          thickness: 0.5,
          color: COLORS.line,
        });
      }

      // Render Team A (top) and Team B (bottom)
      (["a", "b"] as const).forEach((side) => {
        const slot = resolveSlotLabel(match, side);
        const rY = side === "a" ? boxY + rowH : boxY;
        if (slot.isWinner && !isBye) {
          page1.drawRectangle({
            x: colX + 0.5,
            y: rY + 0.5,
            width: colW - scoreColW - 1,
            height: rowH - 1,
            color: COLORS.successTint,
          });
        }
        const availW = (isBye ? colW : colW - scoreColW) - 8;
        page1.drawText(
          fitText(
            slot.text,
            slot.isWinner ? bold : regular,
            nameFontSize,
            availW
          ),
          {
            x: colX + 4,
            y: rY + (rowH - nameFontSize) / 2 + 0.5,
            size: nameFontSize,
            font: slot.isWinner ? bold : regular,
            color: slot.isPlaceholder ? COLORS.muted : COLORS.ink,
          }
        );

        if (!isBye && match.status === "completed") {
          const score = side === "a" ? match.team_a_score : match.team_b_score;
          const pens = side === "a" ? match.team_a_penalties : match.team_b_penalties;
          const scoreStr = pens !== null ? `${score}(${pens})` : `${score}`;
          page1.drawText(scoreStr, {
            x:
              colX +
              colW -
              scoreColW / 2 -
              bold.widthOfTextAtSize(scoreStr, nameFontSize) / 2,
            y: rY + (rowH - nameFontSize) / 2 + 0.5,
            size: nameFontSize,
            font: bold,
            color: COLORS.ink,
          });
        }
      });
    });

    centerYsByCol.push(centers);
  });

  // Draw crisp orthogonal bracket connectors (BOTH top & bottom meet at next match!)
  for (let colIdx = 0; colIdx < numCols - 1; colIdx++) {
    const colX = MARGIN_X + colIdx * (colW + colGap);
    const nextColX = MARGIN_X + (colIdx + 1) * (colW + colGap);
    const midX = colX + colW + colGap / 2;
    const srcCenters = centerYsByCol[colIdx];
    const dstCenters = centerYsByCol[colIdx + 1];

    for (let k = 0; k < dstCenters.length; k++) {
      const topY = srcCenters[k * 2];
      const botY = srcCenters[k * 2 + 1];
      const dstY = dstCenters[k];
      if (topY !== undefined) {
        page1.drawLine({
          start: { x: colX + colW, y: topY },
          end: { x: midX, y: topY },
          thickness: 0.9,
          color: COLORS.connector,
        });
      }
      if (botY !== undefined) {
        page1.drawLine({
          start: { x: colX + colW, y: botY },
          end: { x: midX, y: botY },
          thickness: 0.9,
          color: COLORS.connector,
        });
      }
      if (topY !== undefined && botY !== undefined) {
        page1.drawLine({
          start: { x: midX, y: topY },
          end: { x: midX, y: botY },
          thickness: 0.9,
          color: COLORS.connector,
        });
      }
      page1.drawLine({
        start: { x: midX, y: dstY },
        end: { x: nextColX, y: dstY },
        thickness: 0.9,
        color: COLORS.connector,
      });
    }
  }

  // Clearly separated 3rd Place Playoff Section BELOW the bracket tree
  if (thirdPlaceMatch) {
    const cardW = Math.min(390, usableW);
    const cardH = 58;
    const cardX = MARGIN_X + usableW - cardW;
    const cardY = 44;

    // Subtle separator line across bottom area
    page1.drawLine({
      start: { x: MARGIN_X, y: cardY + cardH + 10 },
      end: { x: PAGE_W - MARGIN_X, y: cardY + cardH + 10 },
      thickness: 0.7,
      color: COLORS.line,
      dashArray: [4, 3],
    });

    // Left explanatory label so nobody confuses it with the Final!
    page1.drawText("THIRD PLACE PLAYOFF (SEPARATE FROM FINAL)", {
      x: MARGIN_X,
      y: cardY + 34,
      size: 8.5,
      font: bold,
      color: COLORS.amber,
    });
    page1.drawText(
      "Both Semi-final winners advance to the FINAL above. Both Semi-final losers play this 3rd Place match.",
      {
        x: MARGIN_X,
        y: cardY + 20,
        size: 7.5,
        font: regular,
        color: COLORS.inkSecondary,
      }
    );

    // 3rd Place Card
    page1.drawRectangle({
      x: cardX,
      y: cardY,
      width: cardW,
      height: cardH,
      color: COLORS.white,
      borderColor: COLORS.amberBorder,
      borderWidth: 1.2,
    });
    page1.drawRectangle({
      x: cardX,
      y: cardY + cardH - 16,
      width: cardW,
      height: 16,
      color: COLORS.amberTint,
    });
    page1.drawText("3RD PLACE PLAYOFF  |  SF-1 LOSER vs SF-2 LOSER", {
      x: cardX + 8,
      y: cardY + cardH - 11,
      size: 7.2,
      font: bold,
      color: COLORS.amber,
    });

    const tRowH = (cardH - 16) / 2;
    page1.drawLine({
      start: { x: cardX, y: cardY + tRowH },
      end: { x: cardX + cardW, y: cardY + tRowH },
      thickness: 0.5,
      color: COLORS.amberBorder,
    });
    page1.drawLine({
      start: { x: cardX + cardW - 42, y: cardY },
      end: { x: cardX + cardW - 42, y: cardY + tRowH * 2 },
      thickness: 0.5,
      color: COLORS.amberBorder,
    });

    (["a", "b"] as const).forEach((side) => {
      const slot = resolveSlotLabel(thirdPlaceMatch, side);
      const rY = side === "a" ? cardY + tRowH : cardY;
      page1.drawText(
        fitText(slot.text, regular, 8, cardW - 56),
        {
          x: cardX + 8,
          y: rY + (tRowH - 8) / 2 + 1,
          size: 8,
          font: slot.isWinner ? bold : regular,
          color: slot.isPlaceholder ? COLORS.inkSecondary : COLORS.ink,
        }
      );
      if (thirdPlaceMatch.status === "completed") {
        const sc =
          side === "a"
            ? thirdPlaceMatch.team_a_score
            : thirdPlaceMatch.team_b_score;
        page1.drawText(String(sc), {
          x: cardX + cardW - 21 - bold.widthOfTextAtSize(String(sc), 8) / 2,
          y: rY + (tRowH - 8) / 2 + 1,
          size: 8,
          font: bold,
          color: COLORS.ink,
        });
      }
    });
  }

  // ========================================================================
  // PAGE 2+: EASY-TO-READ MATCH ORDER & SCORE SHEET TABLE
  // ========================================================================
  const byeTeams = r1Matches
    .filter((m) => m.status === "bye")
    .map((m) =>
      safeText(m.team_a_name || m.team_b_name || m.winner_name || "TBD")
    )
    .filter(Boolean);

  // Sort playable matches sequentially: R1 -> QF -> SF -> 3rd Place -> FINAL
  const playableMatches = allMatches
    .filter((m) => m.status !== "bye")
    .sort((a, b) => {
      const rank = (m: FixturePdfMatch) => {
        if (m.match_stage === "third_place") return 98;
        if (m.match_stage === "final") return 99;
        return m.round_number;
      };
      const dr = rank(a) - rank(b);
      if (dr !== 0) return dr;
      return a.match_number - b.match_number;
    });

  // Table column geometry (NO Time column on HS; UP announces 9:00 AM cleanly in header + Match 1 note)
  const tableCols = [
    { key: "no", label: "#", w: 32 },
    { key: "round", label: "Round", w: 98 },
    { key: "code", label: "Code", w: 54 },
    { key: "a", label: "Team A", w: 222 },
    { key: "vs", label: "", w: 24 },
    { key: "b", label: "Team B", w: 222 },
    { key: "score", label: "Score / Result", w: PAGE_W - MARGIN_X * 2 - 652 },
  ];

  function createSchedulePage(isFirstSchedulePage: boolean): {
    page: PDFPage;
    cursorY: number;
  } {
    const p = pdfDoc.addPage([PAGE_W, PAGE_H]);
    const bY = drawHeaderBanner(
      p,
      fonts,
      options,
      `${categoryLabel} - Match Schedule & Score Sheet`
    );
    let y = bY - 12;

    if (isFirstSchedulePage) {
      if (options.category === "UP") {
        p.drawRectangle({
          x: MARGIN_X,
          y: y - 22,
          width: PAGE_W - MARGIN_X * 2,
          height: 22,
          color: COLORS.primaryTint,
          borderColor: COLORS.primarySoft,
          borderWidth: 0.8,
        });
        p.drawText(
          "UP Section Schedule: Matches start at 9:00 AM. Follow the sequential Match # order below.",
          {
            x: MARGIN_X + 10,
            y: y - 14.5,
            size: 8.5,
            font: bold,
            color: COLORS.primaryDark,
          }
        );
        y -= 30;
      }

      if (byeTeams.length > 0) {
        const byeText = `Teams with Round 1 BYE (Advance directly to Round 2): ${byeTeams.join("   |   ")}`;
        const lines: string[] = [];
        const maxW = PAGE_W - MARGIN_X * 2 - 20;
        let current = "";
        for (const word of byeText.split(" ")) {
          const test = current ? `${current} ${word}` : word;
          if (regular.widthOfTextAtSize(test, 7.6) <= maxW) {
            current = test;
          } else {
            if (current) lines.push(current);
            current = word;
          }
        }
        if (current) lines.push(current);

        const boxHeight = Math.max(24, lines.length * 11 + 10);
        p.drawRectangle({
          x: MARGIN_X,
          y: y - boxHeight,
          width: PAGE_W - MARGIN_X * 2,
          height: boxHeight,
          color: COLORS.amberTint,
          borderColor: COLORS.amberBorder,
          borderWidth: 0.8,
        });
        lines.forEach((ln, idx) => {
          p.drawText(ln, {
            x: MARGIN_X + 10,
            y: y - 13 - idx * 11,
            size: 7.6,
            font: idx === 0 ? bold : regular,
            color: COLORS.ink,
          });
        });
        y -= boxHeight + 10;
      }
    }

    // Table header row
    const thH = 22;
    let cx = MARGIN_X;
    p.drawRectangle({
      x: MARGIN_X,
      y: y - thH,
      width: PAGE_W - MARGIN_X * 2,
      height: thH,
      color: COLORS.ink,
    });
    for (const col of tableCols) {
      if (col.label) {
        const textW = bold.widthOfTextAtSize(col.label, 8);
        const tx =
          col.key === "no" || col.key === "code" || col.key === "score"
            ? cx + (col.w - textW) / 2
            : cx + 7;
        p.drawText(col.label, {
          x: tx,
          y: y - 14.5,
          size: 8,
          font: bold,
          color: COLORS.white,
        });
      }
      cx += col.w;
    }

    return { page: p, cursorY: y - thH };
  }

  let { page: sPage, cursorY } = createSchedulePage(true);
  const rowHeight = 25;

  playableMatches.forEach((match, idx) => {
    if (cursorY - rowHeight < 38) {
      const next = createSchedulePage(false);
      sPage = next.page;
      cursorY = next.cursorY;
    }

    const rY = cursorY - rowHeight;
    const isFinal = match.match_stage === "final";
    const isThird = match.match_stage === "third_place";

    sPage.drawRectangle({
      x: MARGIN_X,
      y: rY,
      width: PAGE_W - MARGIN_X * 2,
      height: rowHeight,
      color: isFinal
        ? COLORS.primaryTint
        : isThird
          ? COLORS.amberTint
          : idx % 2 === 1
            ? COLORS.surfaceSubtle
            : COLORS.white,
      borderColor: COLORS.line,
      borderWidth: 0.5,
    });

    const slotA = resolveSlotLabel(match, "a");
    const slotB = resolveSlotLabel(match, "b");
    const code = getShortCode(match, maxRound);
    const roundText = getRoundShortLabel(match, maxRound);

    let scoreLabel = "_____  -  _____";
    if (match.status === "completed") {
      const pens =
        match.team_a_penalties !== null && match.team_b_penalties !== null
          ? ` (P ${match.team_a_penalties}-${match.team_b_penalties})`
          : "";
      scoreLabel = `${match.team_a_score} - ${match.team_b_score}${pens}`;
    } else if (options.category === "UP" && idx === 0) {
      scoreLabel = "Starts 9:00 AM";
    }

    let cx = MARGIN_X;
    for (const col of tableCols) {
      if (col.key === "no") {
        const val = String(idx + 1);
        sPage.drawText(val, {
          x: cx + (col.w - bold.widthOfTextAtSize(val, 8.2)) / 2,
          y: rY + 8.5,
          size: 8.2,
          font: bold,
          color: COLORS.ink,
        });
      } else if (col.key === "round") {
        sPage.drawText(fitText(roundText, bold, 7.6, col.w - 10), {
          x: cx + 7,
          y: rY + 9,
          size: 7.6,
          font: isFinal || isThird ? bold : regular,
          color: isFinal ? COLORS.primaryDark : isThird ? COLORS.amber : COLORS.ink,
        });
      } else if (col.key === "code") {
        sPage.drawText(code, {
          x: cx + (col.w - bold.widthOfTextAtSize(code, 7.5)) / 2,
          y: rY + 9,
          size: 7.5,
          font: bold,
          color: COLORS.inkSecondary,
        });
      } else if (col.key === "a") {
        sPage.drawText(
          fitText(slotA.text, slotA.isWinner ? bold : regular, 8, col.w - 12),
          {
            x: cx + 7,
            y: rY + 9,
            size: 8,
            font: slotA.isWinner ? bold : regular,
            color: slotA.isPlaceholder ? COLORS.inkSecondary : COLORS.ink,
          }
        );
      } else if (col.key === "vs") {
        const vs = "vs";
        sPage.drawText(vs, {
          x: cx + (col.w - regular.widthOfTextAtSize(vs, 7.5)) / 2,
          y: rY + 9,
          size: 7.5,
          font: regular,
          color: COLORS.muted,
        });
      } else if (col.key === "b") {
        sPage.drawText(
          fitText(slotB.text, slotB.isWinner ? bold : regular, 8, col.w - 12),
          {
            x: cx + 7,
            y: rY + 9,
            size: 8,
            font: slotB.isWinner ? bold : regular,
            color: slotB.isPlaceholder ? COLORS.inkSecondary : COLORS.ink,
          }
        );
      } else if (col.key === "score") {
        const isStartTag = options.category === "UP" && idx === 0 && match.status !== "completed";
        const fnt = isStartTag || match.status === "completed" ? bold : regular;
        const sz = isStartTag ? 7.6 : 8;
        sPage.drawText(scoreLabel, {
          x: cx + (col.w - fnt.widthOfTextAtSize(scoreLabel, sz)) / 2,
          y: rY + 9,
          size: sz,
          font: fnt,
          color: isStartTag
            ? COLORS.primaryDark
            : match.status === "completed"
              ? COLORS.success
              : COLORS.inkSecondary,
        });
      }
      cx += col.w;
    }

    cursorY = rY;
  });

  // Add subtle signature/notes line at the bottom if room allows
  if (cursorY - 56 >= 38) {
    const noteY = cursorY - 38;
    sPage.drawText(
      "Note: Winners advance automatically in the knockout bracket. Semi-final winners play the Final; Semi-final losers play the 3rd Place Playoff.",
      {
        x: MARGIN_X,
        y: noteY + 14,
        size: 7.5,
        font: regular,
        color: COLORS.inkSecondary,
      }
    );
    sPage.drawText("Match Coordinator Signature: ___________________________", {
      x: MARGIN_X,
      y: noteY - 6,
      size: 8,
      font: bold,
      color: COLORS.ink,
    });
  }

  // Stamp footers on all pages
  const pages = pdfDoc.getPages();
  pages.forEach((p, idx) => {
    const left =
      idx === 0
        ? "BYE = Direct advance  |  SF-1 & SF-2 winners go to FINAL  |  SF-1 & SF-2 losers go to 3rd Place Playoff"
        : `${options.tournamentName} ${options.tournamentYear}  |  ${categoryLabel}${options.category === "UP" ? "  |  Starts 9:00 AM" : ""}`;
    drawFooter(p, fonts, left, idx + 1, pages.length);
  });

  return pdfDoc.save();
}
