import type { TournamentCategory } from "@/lib/types/database";

// Exact school names preserved verbatim from tournament roster
export const UP_SCHOOLS: readonly string[] = [
  "A. U. P. S. MANISSERY",
  "A. U. P. S. PALAKKODE",
  "G. H. S. S. Kadambur",
  "T. R. K. H. S.S.Vaniyamkulam",
  "A. U. P. S. CHERUMUNDASSERY",
  "A. U. P. S. PANAMANNA",
  "S. S. O. H. S. Lakkidi",
  "A. U. P. S. MANNANNUR",
  "L. S. N. G. H. S. S. Ottapalam",
  "A. U. P. S. VARODE",
  "H. S. Ananganadi",
  "A. M. U. P. S. CHUNANGAD",
  "B. E. M. U. P. S THRIKKDERI",
  "N. V. A. U. P. S. PANAMANNA SOUTH",
  "K. M. S. B. S. LAKKIDI",
  "A. S. B. S. PERUR",
  "M. S. V. M. U. P. S. CHUNANGAD",
  "A. V. M. H. S. Chunangad",
  "V. K. M. U. P. S. VENGASSERI",
  "S. B. S. MEETNA",
  "GHS Akalur",
  "N. S. S. K. P. T. H.S.Ottapalam",
  "A. U. P. S. KANNIAMPURAM",
] as const;

export const HS_SCHOOLS: readonly string[] = [
  "P. T. M. H. S. Thrikkadeeri",
  "S. S. O. H. S. Lakkidi",
  "G. H. S. S. Kadambur",
  "T. R. K. H. S.S.Vaniyamkulam",
  "L. S. N. G. H. S. S. Ottapalam",
  "H. S. Ananganadi",
  "A. V. M. H. S. Chunangad",
  "K. P. S. M. M. V. H. S. S.Varode",
  "N. S. S. K. P. T. H.S.Ottapalam",
  "GHS Akalur",
] as const;

export const ELIGIBLE_CLASSES: Record<TournamentCategory, readonly number[]> = {
  UP: [5, 6, 7],
  HS: [8, 9, 10],
};

export const CATEGORY_LABELS: Record<
  TournamentCategory,
  { en: string; ml: string; short: string; classes: string; classesMl: string }
> = {
  UP: {
    en: "Upper Primary Section",
    ml: "ഉപപ്രാഥമിക വിഭാഗം",
    short: "UP",
    classes: "Classes 5, 6, 7",
    classesMl: "ക്ലാസ് 5, 6, 7",
  },
  HS: {
    en: "High School Section",
    ml: "ഹൈസ്കൂൾ വിഭാഗം",
    short: "HS",
    classes: "Classes 8, 9, 10",
    classesMl: "ക്ലാസ് 8, 9, 10",
  },
};

export const STARTING_PLAYERS_COUNT = 9;
export const MAX_SUBSTITUTES_COUNT = 6;
export const MAX_TOTAL_PLAYERS = 15;
