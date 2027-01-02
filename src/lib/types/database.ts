export type TournamentCategory = "UP" | "HS";
export type RegistrationStatus = "pending" | "approved" | "rejected";
export type PaymentStatus = "paid" | "unpaid";
export type PlayerType = "starting" | "substitute";
export type AdminRole = "super_admin" | "admin" | "scorekeeper";
export type MatchStatus = "scheduled" | "live" | "paused" | "completed" | "bye";
export type MatchStage = "knockout" | "final" | "third_place";
export type AwardType = "top_scorer" | "best_player" | "best_goalkeeper";
export type TournamentStatus = "upcoming" | "registration" | "live" | "completed";

export interface School {
  id: string;
  name: string;
  category: TournamentCategory;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Player {
  id: string;
  registration_id: string;
  name: string;
  class: number;
  division: string;
  register_number: string;
  player_type: PlayerType;
  shirt_order: number;
  created_at: string;
  updated_at: string;
}

export interface Registration {
  id: string;
  registration_number: string;
  school_id: string;
  category: TournamentCategory;
  escorting_teacher_name: string;
  escorting_teacher_phone: string;
  status: RegistrationStatus;
  payment_status?: PaymentStatus;
  paid_at?: string | null;
  terms_accepted: boolean;
  submitted_at: string;
  created_at: string;
  updated_at: string;
}

export interface RegistrationWithSchool extends Registration {
  school: Pick<School, "id" | "name" | "category"> | null;
  players?: Player[];
}

export interface AdminUser {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  role: AdminRole;
  created_at: string;
}

export interface MatchRecord {
  id: string;
  category: TournamentCategory;
  round_number: number;
  round_label: string;
  match_number: number;
  bracket_position: number;
  match_stage: MatchStage;
  team_a_registration_id: string | null;
  team_b_registration_id: string | null;
  team_a_score: number;
  team_b_score: number;
  team_a_penalties: number | null;
  team_b_penalties: number | null;
  status: MatchStatus;
  winner_registration_id: string | null;
  next_match_id: string | null;
  next_match_slot: "a" | "b" | null;
  loser_next_match_id: string | null;
  loser_next_match_slot: "a" | "b" | null;
  manual_score_override: boolean;
  scheduled_at: string | null;
  started_at: string | null;
  paused_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MatchWithTeams extends MatchRecord {
  team_a_name: string | null;
  team_a_reg_number: string | null;
  team_b_name: string | null;
  team_b_reg_number: string | null;
  winner_name: string | null;
}

export interface MatchGoalRecord {
  id: string;
  match_id: string;
  registration_id: string;
  player_id: string;
  goal_minute: number;
  created_at: string;
  updated_at: string;
  player_name?: string;
  player_class?: number;
  player_division?: string;
  school_name?: string;
}

export interface TournamentAward {
  id: string;
  category: TournamentCategory;
  award_type: AwardType;
  registration_id: string;
  player_id: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface TournamentSettings {
  id: number;
  tournament_name: string;
  tournament_year: number;
  registration_open: boolean;
  tournament_status: TournamentStatus;
  up_results_published: boolean;
  hs_results_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  admin_user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  admin_email?: string;
  admin_name?: string;
}

export interface PublicMatchSummary {
  id: string;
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
  next_match_id: string | null;
  next_match_slot: "a" | "b" | null;
}

export interface PublicAwardSummary {
  award_type: AwardType;
  player_name: string;
  school_name: string;
  goal_count: number;
}

export interface PublicTournamentSummary {
  published: boolean;
  category: TournamentCategory;
  tournament_name: string;
  tournament_year: number;
  tournament_status?: TournamentStatus;
  matches?: PublicMatchSummary[];
  awards?: PublicAwardSummary[];
}
