import type {
  AdminRole,
  AwardType,
  MatchStage,
  MatchStatus,
  PaymentStatus,
  PlayerType,
  RegistrationStatus,
  TournamentCategory,
  TournamentStatus,
} from "./database";

type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      schools: {
        Row: {
          id: string;
          name: string;
          category: TournamentCategory;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          category: TournamentCategory;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          category?: TournamentCategory;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      registrations: {
        Row: {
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
        };
        Insert: {
          id?: string;
          registration_number: string;
          school_id: string;
          category: TournamentCategory;
          escorting_teacher_name: string;
          escorting_teacher_phone: string;
          status?: RegistrationStatus;
          payment_status?: PaymentStatus;
          paid_at?: string | null;
          terms_accepted?: boolean;
          submitted_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          registration_number?: string;
          school_id?: string;
          category?: TournamentCategory;
          escorting_teacher_name?: string;
          escorting_teacher_phone?: string;
          status?: RegistrationStatus;
          payment_status?: PaymentStatus;
          paid_at?: string | null;
          terms_accepted?: boolean;
          submitted_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fk_registrations_school_category";
            columns: ["school_id", "category"];
            isOneToOne: false;
            referencedRelation: "schools";
            referencedColumns: ["id", "category"];
          }
        ];
      };
      players: {
        Row: {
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
        };
        Insert: {
          id?: string;
          registration_id: string;
          name: string;
          class: number;
          division: string;
          register_number: string;
          player_type: PlayerType;
          shirt_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          registration_id?: string;
          name?: string;
          class?: number;
          division?: string;
          register_number?: string;
          player_type?: PlayerType;
          shirt_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "players_registration_id_fkey";
            columns: ["registration_id"];
            isOneToOne: false;
            referencedRelation: "registrations";
            referencedColumns: ["id"];
          }
        ];
      };
      admin_users: {
        Row: {
          id: string;
          user_id: string;
          email: string;
          full_name: string;
          role: AdminRole;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          email: string;
          full_name?: string;
          role?: AdminRole;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          email?: string;
          full_name?: string;
          role?: AdminRole;
          created_at?: string;
        };
        Relationships: [];
      };
      matches: {
        Row: {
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
        };
        Insert: {
          id?: string;
          category: TournamentCategory;
          round_number: number;
          round_label: string;
          match_number: number;
          bracket_position: number;
          match_stage?: MatchStage;
          team_a_registration_id?: string | null;
          team_b_registration_id?: string | null;
          team_a_score?: number;
          team_b_score?: number;
          team_a_penalties?: number | null;
          team_b_penalties?: number | null;
          status?: MatchStatus;
          winner_registration_id?: string | null;
          next_match_id?: string | null;
          next_match_slot?: "a" | "b" | null;
          loser_next_match_id?: string | null;
          loser_next_match_slot?: "a" | "b" | null;
          manual_score_override?: boolean;
          scheduled_at?: string | null;
          started_at?: string | null;
          paused_at?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          category?: TournamentCategory;
          round_number?: number;
          round_label?: string;
          match_number?: number;
          bracket_position?: number;
          match_stage?: MatchStage;
          team_a_registration_id?: string | null;
          team_b_registration_id?: string | null;
          team_a_score?: number;
          team_b_score?: number;
          team_a_penalties?: number | null;
          team_b_penalties?: number | null;
          status?: MatchStatus;
          winner_registration_id?: string | null;
          next_match_id?: string | null;
          next_match_slot?: "a" | "b" | null;
          loser_next_match_id?: string | null;
          loser_next_match_slot?: "a" | "b" | null;
          manual_score_override?: boolean;
          scheduled_at?: string | null;
          started_at?: string | null;
          paused_at?: string | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      match_goals: {
        Row: {
          id: string;
          match_id: string;
          registration_id: string;
          player_id: string;
          goal_minute: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          match_id: string;
          registration_id: string;
          player_id: string;
          goal_minute: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          match_id?: string;
          registration_id?: string;
          player_id?: string;
          goal_minute?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      tournament_awards: {
        Row: {
          id: string;
          category: TournamentCategory;
          award_type: AwardType;
          registration_id: string;
          player_id: string;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          category: TournamentCategory;
          award_type: AwardType;
          registration_id: string;
          player_id: string;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          category?: TournamentCategory;
          award_type?: AwardType;
          registration_id?: string;
          player_id?: string;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      tournament_settings: {
        Row: {
          id: number;
          tournament_name: string;
          tournament_year: number;
          registration_open: boolean;
          tournament_status: TournamentStatus;
          up_results_published: boolean;
          hs_results_published: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: number;
          tournament_name?: string;
          tournament_year?: number;
          registration_open?: boolean;
          tournament_status?: TournamentStatus;
          up_results_published?: boolean;
          hs_results_published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: number;
          tournament_name?: string;
          tournament_year?: number;
          registration_open?: boolean;
          tournament_status?: TournamentStatus;
          up_results_published?: boolean;
          hs_results_published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          admin_user_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          admin_user_id?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          admin_user_id?: string | null;
          action?: string;
          entity_type?: string;
          entity_id?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      rate_limits: {
        Row: {
          bucket_key: string;
          hit_count: number;
          window_started_at: string;
        };
        Insert: {
          bucket_key: string;
          hit_count: number;
          window_started_at: string;
        };
        Update: {
          bucket_key?: string;
          hit_count?: number;
          window_started_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: {
      check_rate_limit: {
        Args: {
          p_bucket_key: string;
          p_max_hits: number;
          p_window_seconds: number;
        };
        Returns: Json;
      };
      submit_registration: {
        Args: {
          p_school_id: string;
          p_category: TournamentCategory;
          p_teacher_name: string;
          p_teacher_phone: string;
          p_terms_accepted: boolean;
          p_players: Json;
        };
        Returns: Json;
      };
      update_registration_full: {
        Args: {
          p_registration_id: string;
          p_teacher_name: string;
          p_teacher_phone: string;
          p_status: RegistrationStatus;
          p_players: Json;
          p_admin_user_id: string;
        };
        Returns: Json;
      };
      save_knockout_bracket: {
        Args: {
          p_category: TournamentCategory;
          p_matches: Json;
          p_replace_unstarted: boolean;
          p_admin_user_id: string;
        };
        Returns: Json;
      };
      record_match_goal: {
        Args: {
          p_match_id: string;
          p_registration_id: string;
          p_player_id: string;
          p_goal_minute: number;
          p_admin_user_id: string;
        };
        Returns: Json;
      };
      update_match_goal: {
        Args: {
          p_goal_id: string;
          p_registration_id: string;
          p_player_id: string;
          p_goal_minute: number;
          p_admin_user_id: string;
        };
        Returns: Json;
      };
      delete_match_goal: {
        Args: {
          p_goal_id: string;
          p_admin_user_id: string;
        };
        Returns: Json;
      };
      complete_match: {
        Args: {
          p_match_id: string;
          p_team_a_penalties: number | null;
          p_team_b_penalties: number | null;
          p_admin_user_id: string;
        };
        Returns: Json;
      };
      get_public_tournament_summary: {
        Args: {
          p_category: TournamentCategory;
        };
        Returns: Json;
      };
    };
    Enums: {
      tournament_category: TournamentCategory;
      registration_status: RegistrationStatus;
      player_type: PlayerType;
      admin_role: AdminRole;
      match_status: MatchStatus;
      match_stage: MatchStage;
      award_type: AwardType;
      tournament_status: TournamentStatus;
    };
    CompositeTypes: Record<never, never>;
  };
};
