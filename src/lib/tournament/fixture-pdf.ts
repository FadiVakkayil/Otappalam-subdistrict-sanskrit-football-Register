import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import type {
  MatchStage,
  MatchStatus,
  TournamentCategory,
} from "@/lib/types/database";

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
  primaryDark: rgb(0.086, 0.345, 0.627), // #1658A0
  primaryTint: rgb(0.922, 0.961, 1.0), // #EBF5FF
  primarySoft: rgb(0.753, 0.859, 0.965), // #C0DBF6
  ink: rgb(0.082, 0.169, 0.271), // #152B45
  inkSecondary: rgb(0.32, 0.405, 0.5), // #526780
  muted: rgb(0.54, 0.615, 0.695),
  white: rgb(1, 1, 1),
  surfaceSubtle: rgb(0.973, 0.984, 0.996),
  border: rgb(0.71, 0.79, 0.87),
  borderStrong: rgb(0.49, 0.61, 0.74),
  connector: rgb(0.32, 0.47, 0.64),
  success: rgb(0.075, 0.58, 0.376), // #139460
  successTint: rgb(0.905, 0.976, 0.945),
  amber: rgb(0.745, 0.388, 0.016), // #BE6304
  amberTint: rgb(1.0, 0.969, 0.906),
  amberBorder: rgb(0.91, 0.706, 0.38),
  red: rgb(0.84, 0.125, 0.125), // #D62020 — locked computer notice
  redTint: rgb(1.0, 0.945, 0.945),
};

const LOCKED_NOTICE =
  "The fixture is completely generated and locked by Computer";

const PAGE_W = 841.89; // A4 Landscape width (pt)
const PAGE_H = 595.28; // A4 Landscape height (pt)
const MARGIN_X = 24;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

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
  const remaining = maxRound - m.round_number;
  if (remaining === 1) return `SF-${m.match_number}`;
  if (remaining === 2) return `QF-${m.match_number}`;
  return `R${m.round_number}-M${m.match_number}`;
}

function getRoundShortLabel(m: FixturePdfMatch, maxRound: number): string {
  if (m.match_stage === "final") return "Final";
  if (m.match_stage === "third_place") return "3rd Place Playoff";
  const remaining = maxRound - m.round_number;
  if (remaining === 1) return "Semi-final";
  if (remaining === 2) return "Quarter-final";
  return m.round_label;
}

function drawPosterHeader(
  page: PDFPage,
  fonts: { regular: PDFFont; bold: PDFFont },
  opts: FixturePdfOptions,
  pageSubtitle: string
): number {
  const topY = PAGE_H - 14;
  // Crisp thin blue accent rule at top of poster
  page.drawRectangle({
    x: MARGIN_X,
    y: topY - 4,
    width: CONTENT_W,
    height: 4,
    color: COLORS.primary,
  });

  const headerBottomY = topY - 62;

  // Header clean white background framed subtly on bottom
  page.drawLine({
    start: { x: MARGIN_X, y: headerBottomY },
    end: { x: PAGE_W - MARGIN_X, y: headerBottomY },
    thickness: 1,
    color: COLORS.borderStrong,
  });

  // Left: Tournament title + conducting org + subtitle
  const title = safeText(`${opts.tournamentName} ${opts.tournamentYear}`);
  page.drawText(fitText(title, fonts.bold, 17, 465), {
    x: MARGIN_X + 2,
    y: topY - 25,
    size: 17,
    font: fonts.bold,
    color: COLORS.ink,
  });

  page.drawText(
    fitText(
      `Conducted by Sanskrit Teachers Association   |   ${pageSubtitle}`,
      fonts.regular,
      8.2,
      490
    ),
    {
      x: MARGIN_X + 2,
      y: topY - 39,
      size: 8.2,
      font: fonts.regular,
      color: COLORS.inkSecondary,
    }
  );

  // Prominent RED notice requested by user
  page.drawText(LOCKED_NOTICE, {
    x: MARGIN_X + 2,
    y: topY - 54,
    size: 8.4,
    font: fonts.bold,
    color: COLORS.red,
  });

  // Right: Section badge card (UP includes 9:00 AM; HS strictly has NO time anywhere!)
  const isUP = opts.category === "UP";
  const badgeW = isUP ? 214 : 184;
  const badgeH = 44;
  const badgeX = PAGE_W - MARGIN_X - badgeW;
  const badgeY = headerBottomY + 7;

  page.drawRectangle({
    x: badgeX,
    y: badgeY,
    width: badgeW,
    height: badgeH,
    color: isUP ? COLORS.primaryTint : COLORS.surfaceSubtle,
    borderColor: isUP ? COLORS.primary : COLORS.borderStrong,
    borderWidth: 1.2,
  });

  const secTitle = isUP ? "UPPER PRIMARY SECTION" : "HIGH SCHOOL SECTION";
  const secTitleW = fonts.bold.widthOfTextAtSize(secTitle, 10.5);
  page.drawText(secTitle, {
    x: badgeX + (badgeW - secTitleW) / 2,
    y: badgeY + (isUP ? 25 : 22),
    size: 10.5,
    font: fonts.bold,
    color: isUP ? COLORS.primaryDark : COLORS.ink,
  });

  const secSub = isUP
    ? "Classes 5, 6 & 7  |  Starts at 9:00 AM"
    : "Classes 8, 9 & 10";
  const secSubW = fonts.bold.widthOfTextAtSize(secSub, 8.2);
  page.drawText(secSub, {
    x: badgeX + (badgeW - secSubW) / 2,
    y: badgeY + (isUP ? 10 : 10),
    size: 8.2,
    font: fonts.bold,
    color: isUP ? COLORS.primary : COLORS.inkSecondary,
  });

  return headerBottomY;
}

function drawFooter(
  page: PDFPage,
  fonts: { regular: PDFFont; bold: PDFFont },
  leftText: string,
  pageNumber: number
) {
  const y = 12;
  page.drawLine({
    start: { x: MARGIN_X, y: y + 10 },
    end: { x: PAGE_W - MARGIN_X, y: y + 10 },
    thickness: 0.6,
    color: COLORS.border,
  });
  page.drawText(safeText(leftText), {
    x: MARGIN_X,
    y,
    size: 6.8,
    font: fonts.regular,
    color: COLORS.inkSecondary,
  });
  const right = `Page ${pageNumber} of 2`;
  page.drawText(right, {
    x: PAGE_W - MARGIN_X - fonts.bold.widthOfTextAtSize(right, 7),
    y,
    size: 7,
    font: fonts.bold,
    color: COLORS.ink,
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

  // Exact sequential Play Order matching Page 1 <-> Page 2 (1-to-1!)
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

  const playOrderById = new Map<string, number>();
  playableMatches.forEach((m, idx) => playOrderById.set(m.id, idx + 1));

  // Build lookup maps for clear feeder labels
  const winnerFeeders = new Map<
    string,
    { a?: FixturePdfMatch; b?: FixturePdfMatch }
  >();
  const loserFeeders = new Map<
    string,
    { a?: FixturePdfMatch; b?: FixturePdfMatch }
  >();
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
  ): {
    text: string;
    isPlaceholder: boolean;
    isBye: boolean;
    isWinner: boolean;
  } {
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
      const pNo = playOrderById.get(feeder.id);
      const code = getShortCode(feeder, maxRound);
      return {
        text: pNo ? `Winner of M${pNo} (${code})` : `Winner of ${code}`,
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
        const pNo = playOrderById.get(fallbackFeeder.id);
        const code = getShortCode(fallbackFeeder, maxRound);
        return {
          text: pNo ? `Winner of M${pNo} (${code})` : `Winner of ${code}`,
          isPlaceholder: true,
          isBye: false,
          isWinner: false,
        };
      }
    }
    return { text: "TBD", isPlaceholder: true, isBye: false, isWinner: false };
  }

  const r1Matches = byRound.get(roundNumbers[0] ?? 1) ?? [];
  const byeCount = r1Matches.filter((m) => m.status === "bye").length;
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
  // PAGE 1 — OFFICIAL KNOCKOUT BRACKET DIAGRAM (STRICTLY 1 PAGE)
  // ========================================================================
  const page1 = pdfDoc.addPage([PAGE_W, PAGE_H]);
  const h1Bottom = drawPosterHeader(
    page1,
    fonts,
    options,
    "Official Knockout Bracket Diagram"
  );

  // Compact metadata bar right below header
  const metaBarY = h1Bottom - 20;
  page1.drawRectangle({
    x: MARGIN_X,
    y: metaBarY,
    width: CONTENT_W,
    height: 16,
    color: COLORS.surfaceSubtle,
    borderColor: COLORS.border,
    borderWidth: 0.6,
  });

  const metaParts = [
    `${r1TeamCount} Teams`,
    `${bracketSlots}-Slot Knockout`,
    byeCount > 0 ? `${byeCount} BYE${byeCount > 1 ? "s" : ""}` : "No BYEs",
    `${playableMatches.length} Matches to Play`,
    thirdPlaceMatch ? "Includes 3rd Place Playoff" : null,
  ]
    .filter(Boolean)
    .join("   •   ");

  page1.drawText(safeText(metaParts), {
    x: MARGIN_X + 8,
    y: metaBarY + 5,
    size: 7.4,
    font: bold,
    color: COLORS.ink,
  });

  const rightMeta = "Match numbers (M1, M2...) match Page 2 schedule";
  page1.drawText(rightMeta, {
    x: PAGE_W - MARGIN_X - 8 - regular.widthOfTextAtSize(rightMeta, 7),
    y: metaBarY + 5,
    size: 7,
    font: regular,
    color: COLORS.inkSecondary,
  });

  // Maximize vertical bracket area while keeping a clean separated 3rd Place strip at bottom
  const thirdStripH = thirdPlaceMatch ? 66 : 0;
  const thirdStripGap = thirdPlaceMatch ? 10 : 0;
  const roundHeaderH = 18;
  const treeHeaderTopY = metaBarY - 6;
  const treeTopY = treeHeaderTopY - roundHeaderH - 5;
  const treeBottomY = 28 + thirdStripH + thirdStripGap;
  const treeH = treeTopY - treeBottomY;

  const numCols = Math.max(1, roundNumbers.length);
  const colGap = numCols >= 5 ? 16 : numCols === 4 ? 22 : 30;
  const colW = (CONTENT_W - colGap * (numCols - 1)) / numCols;

  // Generous, write-friendly box heights scaled per round!
  const maxR1 = Math.max(1, r1Matches.length);
  const r1SlotH = treeH / maxR1;
  const r1BoxH = Math.min(72, Math.max(22, r1SlotH - (maxR1 >= 12 ? 2.5 : 5)));

  function getBoxDimensionsForCol(colIdx: number) {
    const colMatchesCount = (byRound.get(roundNumbers[colIdx]) ?? []).length;
    const slotH = treeH / Math.max(1, colMatchesCount);
    // Later rounds (QF / SF / Final) expand noticeably for easy pen score entry!
    const preferred =
      colIdx === numCols - 1
        ? r1BoxH + 26
        : colIdx === numCols - 2
          ? r1BoxH + 16
          : colIdx === 0
            ? r1BoxH
            : r1BoxH + 10;
    const boxH = Math.min(82, Math.min(slotH - 6, Math.max(22, preferred)));
    const headH = boxH <= 25 ? 8 : boxH <= 38 ? 11.5 : boxH <= 54 ? 13 : 15;
    const rowH = (boxH - headH) / 2;
    const nameSize =
      boxH <= 25 ? 5.6 : boxH <= 38 ? 6.8 : boxH <= 52 ? 7.8 : boxH <= 66 ? 8.6 : 9.2;
    const codeSize = boxH <= 25 ? 5.0 : boxH <= 38 ? 6.2 : 7.0;
    const scoreW = boxH <= 25 ? 24 : boxH <= 42 ? 32 : 38;
    return { slotH, boxH, headH, rowH, nameSize, codeSize, scoreW };
  }

  const centerYsByCol: number[][] = [];

  roundNumbers.forEach((roundNum, colIdx) => {
    const colMatches = byRound.get(roundNum) ?? [];
    const colX = MARGIN_X + colIdx * (colW + colGap);
    const isFinalCol = colIdx === numCols - 1;
    const dims = getBoxDimensionsForCol(colIdx);

    const roundLabel = isFinalCol
      ? "FINAL"
      : (colMatches[0]?.round_label || `Round ${roundNum}`).toUpperCase();

    // Clean crisp Round Header Bar
    page1.drawRectangle({
      x: colX,
      y: treeHeaderTopY - roundHeaderH,
      width: colW,
      height: roundHeaderH,
      color: isFinalCol ? COLORS.primary : COLORS.ink,
    });
    const rlw = bold.widthOfTextAtSize(roundLabel, 7.8);
    page1.drawText(roundLabel, {
      x: colX + (colW - rlw) / 2,
      y: treeHeaderTopY - roundHeaderH + 5.5,
      size: 7.8,
      font: bold,
      color: COLORS.white,
    });

    const centers: number[] = [];

    colMatches.forEach((match, idx) => {
      const centerY = treeTopY - dims.slotH * (idx + 0.5);
      const boxY = centerY - dims.boxH / 2;
      centers.push(centerY);

      const isFinal = match.match_stage === "final";
      const isBye = match.status === "bye";
      const isDone = match.status === "completed";
      const playNo = playOrderById.get(match.id);
      const code = getShortCode(match, maxRound);

      // Card outline
      page1.drawRectangle({
        x: colX,
        y: boxY,
        width: colW,
        height: dims.boxH,
        color: isBye ? COLORS.surfaceSubtle : COLORS.white,
        borderColor: isFinal
          ? COLORS.primary
          : isDone
            ? COLORS.success
            : isBye
              ? COLORS.amberBorder
              : COLORS.borderStrong,
        borderWidth: isFinal ? 1.5 : 0.9,
      });

      // Colored left accent stripe
      page1.drawRectangle({
        x: colX,
        y: boxY,
        width: 3,
        height: dims.boxH,
        color: isFinal
          ? COLORS.primary
          : isDone
            ? COLORS.success
            : isBye
              ? COLORS.amber
              : COLORS.primarySoft,
      });

      // Match Header Strip
      page1.drawRectangle({
        x: colX + 3,
        y: boxY + dims.boxH - dims.headH,
        width: colW - 3,
        height: dims.headH,
        color: isFinal
          ? COLORS.primaryTint
          : isBye
            ? COLORS.amberTint
            : COLORS.surfaceSubtle,
      });

      const headerLeft = isFinal
        ? playNo
          ? `M${playNo}  |  FINAL MATCH`
          : "FINAL MATCH"
        : isBye
          ? `${code}`
          : playNo
            ? `M${playNo}  |  ${code}`
            : code;

      page1.drawText(headerLeft, {
        x: colX + 7,
        y: boxY + dims.boxH - dims.headH + (dims.headH - dims.codeSize) / 2 + 0.5,
        size: dims.codeSize,
        font: bold,
        color: isFinal
          ? COLORS.primaryDark
          : isBye
            ? COLORS.amber
            : COLORS.inkSecondary,
      });

      if (isBye) {
        const tag = "BYE - DIRECT ADVANCE";
        const tw = bold.widthOfTextAtSize(tag, Math.max(4.6, dims.codeSize - 0.4));
        if (tw < colW * 0.62) {
          page1.drawText(tag, {
            x: colX + colW - tw - 5,
            y:
              boxY +
              dims.boxH -
              dims.headH +
              (dims.headH - dims.codeSize) / 2 +
              0.5,
            size: Math.max(4.6, dims.codeSize - 0.4),
            font: bold,
            color: COLORS.amber,
          });
        }
      } else if (isDone) {
        const tag = "FINAL SCORE";
        const sz = Math.max(4.6, dims.codeSize - 0.4);
        page1.drawText(tag, {
          x: colX + colW - bold.widthOfTextAtSize(tag, sz) - 5,
          y:
            boxY + dims.boxH - dims.headH + (dims.headH - dims.codeSize) / 2 + 0.5,
          size: sz,
          font: bold,
          color: COLORS.success,
        });
      }

      // Horizontal divider between header and rows
      page1.drawLine({
        start: { x: colX + 3, y: boxY + dims.boxH - dims.headH },
        end: { x: colX + colW, y: boxY + dims.boxH - dims.headH },
        thickness: 0.5,
        color: COLORS.border,
      });

      // Row divider between Team A and Team B
      page1.drawLine({
        start: { x: colX + 3, y: boxY + dims.rowH },
        end: { x: colX + colW, y: boxY + dims.rowH },
        thickness: 0.5,
        color: COLORS.border,
      });

      // Generous blank score box divider on non-BYE matches
      if (!isBye) {
        page1.drawLine({
          start: { x: colX + colW - dims.scoreW, y: boxY },
          end: { x: colX + colW - dims.scoreW, y: boxY + dims.rowH * 2 },
          thickness: 0.7,
          color: COLORS.borderStrong,
        });
      }

      (["a", "b"] as const).forEach((side) => {
        const slot = resolveSlotLabel(match, side);
        const rY = side === "a" ? boxY + dims.rowH : boxY;
        if (slot.isWinner && !isBye) {
          page1.drawRectangle({
            x: colX + 3,
            y: rY + 0.5,
            width: colW - dims.scoreW - 3.5,
            height: dims.rowH - 1,
            color: COLORS.successTint,
          });
        }
        const availW = (isBye ? colW : colW - dims.scoreW) - 11;
        page1.drawText(
          fitText(
            slot.text,
            slot.isWinner ? bold : regular,
            dims.nameSize,
            availW
          ),
          {
            x: colX + 7,
            y: rY + (dims.rowH - dims.nameSize) / 2 + 0.5,
            size: dims.nameSize,
            font: slot.isWinner ? bold : regular,
            color: slot.isPlaceholder ? COLORS.muted : COLORS.ink,
          }
        );

        if (!isBye && isDone) {
          const score = side === "a" ? match.team_a_score : match.team_b_score;
          const pens =
            side === "a" ? match.team_a_penalties : match.team_b_penalties;
          const scoreStr = pens !== null ? `${score}(${pens})` : `${score}`;
          page1.drawText(scoreStr, {
            x:
              colX +
              colW -
              dims.scoreW / 2 -
              bold.widthOfTextAtSize(scoreStr, dims.nameSize) / 2,
            y: rY + (dims.rowH - dims.nameSize) / 2 + 0.5,
            size: dims.nameSize,
            font: bold,
            color: COLORS.ink,
          });
        }
      });
    });

    centerYsByCol.push(centers);
  });

  // Crisp orthogonal vector connectors — SF-1 & SF-2 unmistakably join into FINAL!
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
          thickness: 1.1,
          color: COLORS.connector,
        });
      }
      if (botY !== undefined) {
        page1.drawLine({
          start: { x: colX + colW, y: botY },
          end: { x: midX, y: botY },
          thickness: 1.1,
          color: COLORS.connector,
        });
      }
      if (topY !== undefined && botY !== undefined) {
        page1.drawLine({
          start: { x: midX, y: topY },
          end: { x: midX, y: botY },
          thickness: 1.1,
          color: COLORS.connector,
        });
      }
      page1.drawLine({
        start: { x: midX, y: dstY },
        end: { x: nextColX, y: dstY },
        thickness: 1.1,
        color: COLORS.connector,
      });
    }
  }

  // Full-width separated 3rd Place Playoff strip at the bottom of Page 1
  if (thirdPlaceMatch) {
    const stripY = 28;
    const thirdPlayNo = playOrderById.get(thirdPlaceMatch.id);
    page1.drawRectangle({
      x: MARGIN_X,
      y: stripY,
      width: CONTENT_W,
      height: thirdStripH,
      color: COLORS.amberTint,
      borderColor: COLORS.amberBorder,
      borderWidth: 1.1,
    });

    // Left accent bar
    page1.drawRectangle({
      x: MARGIN_X,
      y: stripY,
      width: 5,
      height: thirdStripH,
      color: COLORS.amber,
    });

    // Left explanation
    page1.drawText(
      thirdPlayNo
        ? `M${thirdPlayNo}  |  THIRD PLACE PLAYOFF (SEPARATE FROM FINAL)`
        : "THIRD PLACE PLAYOFF (SEPARATE FROM FINAL)",
      {
        x: MARGIN_X + 16,
        y: stripY + 41,
        size: 9.5,
        font: bold,
        color: COLORS.amber,
      }
    );
    page1.drawText(
      "Both Semi-final winners advance to the FINAL above. Both Semi-final losers play this match for 3rd Place.",
      {
        x: MARGIN_X + 16,
        y: stripY + 25,
        size: 7.8,
        font: regular,
        color: COLORS.ink,
      }
    );
    page1.drawText(
      "Participants: Loser of Semi-final 1 (SF-1)   vs   Loser of Semi-final 2 (SF-2)",
      {
        x: MARGIN_X + 16,
        y: stripY + 11,
        size: 7.6,
        font: bold,
        color: COLORS.inkSecondary,
      }
    );

    // Right: Big spacious write-in card for 3rd place match
    const cardW = 300;
    const cardH = 54;
    const cardX = PAGE_W - MARGIN_X - cardW - 10;
    const cardY = stripY + (thirdStripH - cardH) / 2;

    page1.drawRectangle({
      x: cardX,
      y: cardY,
      width: cardW,
      height: cardH,
      color: COLORS.white,
      borderColor: COLORS.amberBorder,
      borderWidth: 1,
    });
    page1.drawLine({
      start: { x: cardX, y: cardY + cardH / 2 },
      end: { x: cardX + cardW, y: cardY + cardH / 2 },
      thickness: 0.6,
      color: COLORS.amberBorder,
    });
    page1.drawLine({
      start: { x: cardX + cardW - 48, y: cardY },
      end: { x: cardX + cardW - 48, y: cardY + cardH },
      thickness: 0.7,
      color: COLORS.amberBorder,
    });

    (["a", "b"] as const).forEach((side) => {
      const slot = resolveSlotLabel(thirdPlaceMatch, side);
      const rY = side === "a" ? cardY + cardH / 2 : cardY;
      page1.drawText(fitText(slot.text, regular, 8.6, cardW - 64), {
        x: cardX + 9,
        y: rY + (cardH / 2 - 8.6) / 2 + 1,
        size: 8.6,
        font: slot.isWinner ? bold : regular,
        color: slot.isPlaceholder ? COLORS.inkSecondary : COLORS.ink,
      });
      if (thirdPlaceMatch.status === "completed") {
        const sc = String(
          side === "a"
            ? thirdPlaceMatch.team_a_score
            : thirdPlaceMatch.team_b_score
        );
        page1.drawText(sc, {
          x: cardX + cardW - 24 - bold.widthOfTextAtSize(sc, 9) / 2,
          y: rY + (cardH / 2 - 9) / 2 + 1,
          size: 9,
          font: bold,
          color: COLORS.ink,
        });
      }
    });
  }

  drawFooter(
    page1,
    fonts,
    "BYE = Direct advance  |  SF-1 & SF-2 winners -> FINAL  |  SF-1 & SF-2 losers -> 3rd Place Playoff",
    1
  );

  // ========================================================================
  // PAGE 2 — PRINTABLE MATCH SCHEDULE & OFFICIAL RESULT SHEET (STRICTLY 1 PAGE)
  // ========================================================================
  const page2 = pdfDoc.addPage([PAGE_W, PAGE_H]);
  const h2Bottom = drawPosterHeader(
    page2,
    fonts,
    options,
    "Match Schedule & Official Result Sheet"
  );

  let cursorY = h2Bottom - 10;

  // UP-only start time strip (HS strictly omits all time info!)
  if (options.category === "UP") {
    page2.drawRectangle({
      x: MARGIN_X,
      y: cursorY - 22,
      width: CONTENT_W,
      height: 22,
      color: COLORS.primaryTint,
      borderColor: COLORS.primarySoft,
      borderWidth: 0.9,
    });
    page2.drawText(
      "UPPER PRIMARY SCHEDULE: Matches start at 9:00 AM. Follow the match order sequentially from Match M1 to the Final.",
      {
        x: MARGIN_X + 10,
        y: cursorY - 14.5,
        size: 8.6,
        font: bold,
        color: COLORS.primaryDark,
      }
    );
    cursorY -= 29;
  }

  // Round 1 BYE summary box
  const byeTeams = r1Matches
    .filter((m) => m.status === "bye")
    .map((m) =>
      safeText(m.team_a_name || m.team_b_name || m.winner_name || "TBD")
    )
    .filter(Boolean);

  if (byeTeams.length > 0) {
    const byeLabel = `Round 1 BYE (Direct Advance to Round 2):  ${byeTeams.join("   •   ")}`;
    const maxW = CONTENT_W - 20;
    const lines: string[] = [];
    let current = "";
    for (const word of byeLabel.split(" ")) {
      const test = current ? `${current} ${word}` : word;
      if (regular.widthOfTextAtSize(test, 7.6) <= maxW) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);

    const byeBoxH = Math.max(22, lines.length * 10.5 + 9);
    page2.drawRectangle({
      x: MARGIN_X,
      y: cursorY - byeBoxH,
      width: CONTENT_W,
      height: byeBoxH,
      color: COLORS.amberTint,
      borderColor: COLORS.amberBorder,
      borderWidth: 0.8,
    });
    lines.forEach((ln, idx) => {
      page2.drawText(safeText(ln), {
        x: MARGIN_X + 10,
        y: cursorY - 12.5 - idx * 10.5,
        size: 7.6,
        font: idx === 0 ? bold : regular,
        color: COLORS.ink,
      });
    });
    cursorY -= byeBoxH + 10;
  }

  // Clean aligned full-width table spanning exact CONTENT_W (793.89pt)
  const cols = [
    { key: "match", label: "Match", w: 62 },
    { key: "round", label: "Round / Stage", w: 112 },
    { key: "teamA", label: "Team A", w: 200 },
    { key: "vs", label: "", w: 24 },
    { key: "teamB", label: "Team B", w: 200 },
    { key: "score", label: "Score (A - B)", w: 86 },
    { key: "winner", label: "Winner", w: CONTENT_W - 684 },
  ];

  // Table header
  const thH = 24;
  page2.drawRectangle({
    x: MARGIN_X,
    y: cursorY - thH,
    width: CONTENT_W,
    height: thH,
    color: COLORS.ink,
  });

  let hx = MARGIN_X;
  for (const col of cols) {
    if (col.label) {
      const tw = bold.widthOfTextAtSize(col.label, 8.2);
      const tx =
        col.key === "match" || col.key === "score"
          ? hx + (col.w - tw) / 2
          : hx + 8;
      page2.drawText(col.label, {
        x: tx,
        y: cursorY - 15.5,
        size: 8.2,
        font: bold,
        color: COLORS.white,
      });
    }
    hx += col.w;
  }
  cursorY -= thH;

  // Dynamic row height guarantees ALL matches stay on Page 2 (Total = EXACTLY 2 PAGES!)
  const footerReserveY = 74; // space for signature + venue + footer
  const availableTableH = Math.max(120, cursorY - footerReserveY);
  const rowCount = Math.max(1, playableMatches.length);
  const rowH = Math.min(44, Math.max(12.5, availableTableH / rowCount));
  const rowFont = rowH >= 32 ? 8.8 : rowH >= 24 ? 8.2 : rowH >= 18 ? 7.4 : 6.4;
  const subFont = Math.max(5.5, rowFont - 1.4);

  playableMatches.forEach((match, idx) => {
    const rY = cursorY - rowH;
    const isFinal = match.match_stage === "final";
    const isThird = match.match_stage === "third_place";
    const isDone = match.status === "completed";
    const code = getShortCode(match, maxRound);
    const roundText = getRoundShortLabel(match, maxRound);
    const slotA = resolveSlotLabel(match, "a");
    const slotB = resolveSlotLabel(match, "b");

    // Row background
    page2.drawRectangle({
      x: MARGIN_X,
      y: rY,
      width: CONTENT_W,
      height: rowH,
      color: isFinal
        ? COLORS.primaryTint
        : isThird
          ? COLORS.amberTint
          : idx % 2 === 1
            ? COLORS.surfaceSubtle
            : COLORS.white,
      borderColor: isFinal
        ? COLORS.primary
        : isThird
          ? COLORS.amberBorder
          : COLORS.border,
      borderWidth: isFinal ? 0.9 : 0.55,
    });

    // Vertical column separators for crisp grid alignment
    let lx = MARGIN_X;
    cols.forEach((col, cIdx) => {
      if (cIdx > 0 && col.key !== "vs" && col.key !== "teamB") {
        page2.drawLine({
          start: { x: lx, y: rY },
          end: { x: lx, y: rY + rowH },
          thickness: 0.45,
          color: COLORS.border,
        });
      }
      lx += col.w;
    });

    let cx = MARGIN_X;
    for (const col of cols) {
      if (col.key === "match") {
        const mLabel = `M${idx + 1}`;
        const mw = bold.widthOfTextAtSize(mLabel, rowFont + 0.4);
        page2.drawText(mLabel, {
          x: cx + (col.w - mw) / 2,
          y: rY + (rowH >= 24 ? rowH * 0.54 : (rowH - rowFont) / 2 + 1),
          size: rowFont + 0.4,
          font: bold,
          color: isFinal ? COLORS.primaryDark : isThird ? COLORS.amber : COLORS.ink,
        });
        if (rowH >= 24) {
          const cw = regular.widthOfTextAtSize(code, subFont);
          page2.drawText(code, {
            x: cx + (col.w - cw) / 2,
            y: rY + rowH * 0.21,
            size: subFont,
            font: regular,
            color: COLORS.inkSecondary,
          });
        }
      } else if (col.key === "round") {
        const showUpStart = options.category === "UP" && idx === 0 && rowH >= 22;
        page2.drawText(fitText(roundText, bold, rowFont, col.w - 12), {
          x: cx + 8,
          y: showUpStart ? rY + rowH * 0.56 : rY + (rowH - rowFont) / 2 + 1,
          size: rowFont,
          font: isFinal || isThird ? bold : regular,
          color: isFinal
            ? COLORS.primaryDark
            : isThird
              ? COLORS.amber
              : COLORS.ink,
        });
        if (showUpStart) {
          page2.drawText("Starts 9:00 AM", {
            x: cx + 8,
            y: rY + rowH * 0.2,
            size: subFont,
            font: bold,
            color: COLORS.primary,
          });
        }
      } else if (col.key === "teamA") {
        page2.drawText(
          fitText(slotA.text, slotA.isWinner ? bold : regular, rowFont, col.w - 14),
          {
            x: cx + 8,
            y: rY + (rowH - rowFont) / 2 + 1,
            size: rowFont,
            font: slotA.isWinner ? bold : regular,
            color: slotA.isPlaceholder ? COLORS.inkSecondary : COLORS.ink,
          }
        );
      } else if (col.key === "vs") {
        const vs = "vs";
        page2.drawText(vs, {
          x: cx + (col.w - regular.widthOfTextAtSize(vs, subFont + 0.5)) / 2,
          y: rY + (rowH - subFont) / 2 + 1,
          size: subFont + 0.5,
          font: bold,
          color: COLORS.muted,
        });
      } else if (col.key === "teamB") {
        page2.drawText(
          fitText(slotB.text, slotB.isWinner ? bold : regular, rowFont, col.w - 14),
          {
            x: cx + 8,
            y: rY + (rowH - rowFont) / 2 + 1,
            size: rowFont,
            font: slotB.isWinner ? bold : regular,
            color: slotB.isPlaceholder ? COLORS.inkSecondary : COLORS.ink,
          }
        );
      } else if (col.key === "score") {
        // Real pen-friendly score boxes [   ] - [   ] (ALWAYS blank for unplayed matches!)
        if (isDone) {
          const pens =
            match.team_a_penalties !== null && match.team_b_penalties !== null
              ? ` (P ${match.team_a_penalties}-${match.team_b_penalties})`
              : "";
          const sc = `${match.team_a_score} - ${match.team_b_score}${pens}`;
          page2.drawText(sc, {
            x: cx + (col.w - bold.widthOfTextAtSize(sc, rowFont)) / 2,
            y: rY + (rowH - rowFont) / 2 + 1,
            size: rowFont,
            font: bold,
            color: COLORS.success,
          });
        } else {
          const sbW = 28;
          const sbH = Math.min(22, Math.max(9.5, rowH - 8));
          const sbY = rY + (rowH - sbH) / 2;
          const leftBoxX = cx + (col.w - (sbW * 2 + 14)) / 2;
          const rightBoxX = leftBoxX + sbW + 14;
          page2.drawRectangle({
            x: leftBoxX,
            y: sbY,
            width: sbW,
            height: sbH,
            color: COLORS.white,
            borderColor: COLORS.borderStrong,
            borderWidth: 0.7,
          });
          page2.drawText("-", {
            x: leftBoxX + sbW + 5.2,
            y: rY + (rowH - rowFont) / 2 + 1,
            size: rowFont,
            font: bold,
            color: COLORS.inkSecondary,
          });
          page2.drawRectangle({
            x: rightBoxX,
            y: sbY,
            width: sbW,
            height: sbH,
            color: COLORS.white,
            borderColor: COLORS.borderStrong,
            borderWidth: 0.7,
          });
        }
      } else if (col.key === "winner") {
        if (isDone && match.winner_name) {
          page2.drawText(
            fitText(match.winner_name, bold, Math.max(6, rowFont - 0.5), col.w - 14),
            {
              x: cx + 7,
              y: rY + (rowH - rowFont) / 2 + 1,
              size: Math.max(6, rowFont - 0.5),
              font: bold,
              color: COLORS.success,
            }
          );
        }
      }
      cx += col.w;
    }

    cursorY = rY;
  });

  // Official Sign-off Strip anchored cleanly at bottom above footer
  const signY = 38;
  page2.drawText("Match Coordinator Signature: ____________________________", {
    x: MARGIN_X,
    y: signY + 6,
    size: 8.2,
    font: bold,
    color: COLORS.ink,
  });
  page2.drawText("Ground / Venue: _______________________", {
    x: MARGIN_X + 340,
    y: signY + 6,
    size: 8.2,
    font: bold,
    color: COLORS.ink,
  });
  page2.drawText("Date: __________________", {
    x: PAGE_W - MARGIN_X - 135,
    y: signY + 6,
    size: 8.2,
    font: bold,
    color: COLORS.ink,
  });

  drawFooter(
    page2,
    fonts,
    `${options.tournamentName} ${options.tournamentYear}  |  ${categoryLabel}${options.category === "UP" ? "  |  Starts 9:00 AM" : ""}`,
    2
  );

  return pdfDoc.save();
}
