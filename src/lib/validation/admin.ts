import { z } from "zod";
import {
  ELIGIBLE_CLASSES,
  MAX_SUBSTITUTES_COUNT,
  STARTING_PLAYERS_COUNT,
} from "@/lib/constants/schools";
import { phoneSchema, playerEntrySchema, categorySchema } from "./registration";
import type { TournamentCategory } from "@/lib/types/database";

export const adminLoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required.").max(200),
});

export const schoolCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "School name must be at least 2 characters.")
    .max(160, "School name must be 160 characters or fewer."),
  category: categorySchema,
  is_active: z.boolean().default(true),
});

export const schoolUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "School name must be at least 2 characters.")
    .max(160, "School name must be 160 characters or fewer.")
    .optional(),
  is_active: z.boolean().optional(),
});

export const tournamentSettingsUpdateSchema = z.object({
  tournament_name: z
    .string()
    .trim()
    .min(3, "Tournament name must be at least 3 characters.")
    .max(160)
    .optional(),
  tournament_year: z.number().int().min(2020).max(2100).optional(),
  registration_open: z.boolean().optional(),
  tournament_status: z
    .enum(["upcoming", "registration", "live", "completed"])
    .optional(),
  up_results_published: z.boolean().optional(),
  hs_results_published: z.boolean().optional(),
});

export const adminAccountCreateSchema = z.object({
  email: z.string().trim().email("Valid email required."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128),
  full_name: z.string().trim().min(2, "Full name is required.").max(100),
  role: z.enum(["super_admin", "admin", "scorekeeper"]),
});

export const adminAccountRoleUpdateSchema = z.object({
  role: z.enum(["super_admin", "admin", "scorekeeper"]),
  full_name: z.string().trim().min(2).max(100).optional(),
});

export const registrationStatusSchema = z.enum([
  "pending",
  "approved",
  "rejected",
]);

export const paymentStatusSchema = z.enum(["paid", "unpaid"]);

export function createAdminRegistrationUpdateSchema(category: TournamentCategory) {
  const allowedClasses = ELIGIBLE_CLASSES[category];
  return z
    .object({
      escorting_teacher_name: z.string().trim().min(2).max(120),
      escorting_teacher_phone: phoneSchema,
      status: registrationStatusSchema,
      players: z
        .array(playerEntrySchema)
        .min(STARTING_PLAYERS_COUNT)
        .max(STARTING_PLAYERS_COUNT + MAX_SUBSTITUTES_COUNT),
    })
    .superRefine((data, ctx) => {
      const starters = data.players.filter((p) => p.player_type === "starting");
      const subs = data.players.filter((p) => p.player_type === "substitute");
      if (starters.length !== STARTING_PLAYERS_COUNT) {
        ctx.addIssue({
          code: "custom",
          path: ["players"],
          message: `Exactly ${STARTING_PLAYERS_COUNT} starting players are required.`,
        });
      }
      if (subs.length > MAX_SUBSTITUTES_COUNT) {
        ctx.addIssue({
          code: "custom",
          path: ["players"],
          message: `Maximum ${MAX_SUBSTITUTES_COUNT} substitutes are allowed.`,
        });
      }
      const seen = new Set<string>();
      data.players.forEach((p, idx) => {
        if (!allowedClasses.includes(p.class)) {
          ctx.addIssue({
            code: "custom",
            path: ["players", idx, "class"],
            message: `${category} players must be in class ${allowedClasses.join(", ")}.`,
          });
        }
        const key = p.register_number.trim().toLowerCase();
        if (seen.has(key)) {
          ctx.addIssue({
            code: "custom",
            path: ["players", idx, "register_number"],
            message: `Duplicate register number: ${p.register_number}`,
          });
        }
        seen.add(key);
      });
    });
}
