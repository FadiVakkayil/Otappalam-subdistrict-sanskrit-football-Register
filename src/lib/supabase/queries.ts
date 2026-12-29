import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type {
  PublicTournamentSummary,
  School,
  TournamentCategory,
  TournamentSettings,
} from "@/lib/types/database";

const DEFAULT_SETTINGS: TournamentSettings = {
  id: 1,
  tournament_name: "Sanskrit Football Tournament",
  tournament_year: 2026,
  registration_open: true,
  tournament_status: "registration",
  up_results_published: false,
  hs_results_published: false,
  created_at: "",
  updated_at: "",
};

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SECRET_KEY
  );
}

export async function getTournamentSettings(): Promise<{
  settings: TournamentSettings;
  dbConnected: boolean;
}> {
  if (!isSupabaseConfigured()) {
    return { settings: DEFAULT_SETTINGS, dbConnected: false };
  }
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("tournament_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (error || !data) {
      return { settings: DEFAULT_SETTINGS, dbConnected: false };
    }
    return { settings: data as TournamentSettings, dbConnected: true };
  } catch {
    return { settings: DEFAULT_SETTINGS, dbConnected: false };
  }
}

export async function getActiveSchoolsByCategory(
  category: TournamentCategory
): Promise<Pick<School, "id" | "name" | "category">[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("schools")
    .select("id, name, category")
    .eq("category", category)
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (error || !data) return [];
  return data as Pick<School, "id" | "name" | "category">[];
}

export async function getPublicTournamentSummary(
  category: TournamentCategory
): Promise<PublicTournamentSummary> {
  if (!isSupabaseConfigured()) {
    return {
      published: false,
      category,
      tournament_name: DEFAULT_SETTINGS.tournament_name,
      tournament_year: DEFAULT_SETTINGS.tournament_year,
    };
  }
  try {
    const supabase = getSupabaseAdmin();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase as any).rpc(
      "get_public_tournament_summary",
      { p_category: category }
    );
    if (error || !data) {
      return {
        published: false,
        category,
        tournament_name: DEFAULT_SETTINGS.tournament_name,
        tournament_year: DEFAULT_SETTINGS.tournament_year,
      };
    }
    return data as PublicTournamentSummary;
  } catch {
    return {
      published: false,
      category,
      tournament_name: DEFAULT_SETTINGS.tournament_name,
      tournament_year: DEFAULT_SETTINGS.tournament_year,
    };
  }
}
