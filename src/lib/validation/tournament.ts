import { z } from "zod";
import { categorySchema } from "./registration";

export const generateBracketMatchSchema = z.object({
  client_key: z.string().min(1).max(60),
  round_number: z.number().int().min(1).max(8),
  round_label: z.string().min(1).max(40),
  match_number: z.number().int().min(1).max(64),
  bracket_position: z.number().int().min(1).max(64),
  match_stage: z.enum(["knockout", "final", "third_place"]),
  team_a_registration_id: z.string().uuid().nullable(),
  team_b_registration_id: z.string().uuid().nullable(),
  is_bye: z.boolean(),
  winner_registration_id: z.string().uuid().nullable(),
  next_match_client_key: z.string().min(1).max(60).nullable(),
  next_match_slot: z.enum(["a", "b"]).nullable(),
  loser_next_match_client_key: z.string().min(1).max(60).nullable(),
  loser_next_match_slot: z.enum(["a", "b"]).nullable(),
});

export const saveBracketSchema = z.object({
  category: categorySchema,
  replace_unstarted: z.boolean().default(false),
  matches: z.array(generateBracketMatchSchema).min(1).max(128),
});

export const matchControlSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start") }),
  z.object({ action: z.literal("pause") }),
  z.object({ action: z.literal("resume") }),
  z.object({
    action: z.literal("schedule"),
    scheduled_at: z.string().nullable(),
  }),
  z.object({
    action: z.literal("override_score"),
    team_a_score: z.number().int().min(0).max(99),
    team_b_score: z.number().int().min(0).max(99),
    reason: z.string().trim().min(3).max(200),
  }),
]);

export const goalCreateSchema = z.object({
  registration_id: z.string().uuid("Select the scoring school."),
  player_id: z.string().uuid("Select the scoring player."),
  goal_minute: z
    .union([z.number(), z.string()])
    .transform((v) => Number(v))
    .refine((v) => Number.isInteger(v) && v >= 0 && v <= 150, {
      message: "Goal minute must be between 0 and 150.",
    }),
});

export const completeMatchSchema = z.object({
  team_a_penalties: z.number().int().min(0).max(50).nullable().optional(),
  team_b_penalties: z.number().int().min(0).max(50).nullable().optional(),
});

export const awardUpsertSchema = z.object({
  category: categorySchema,
  award_type: z.enum(["top_scorer", "best_player", "best_goalkeeper"]),
  registration_id: z.string().uuid("Select a school."),
  player_id: z.string().uuid("Select a player from the school squad."),
  notes: z.string().trim().max(240).optional().nullable(),
});
