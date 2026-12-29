import { z } from "zod";
import {
  ELIGIBLE_CLASSES,
  MAX_SUBSTITUTES_COUNT,
  STARTING_PLAYERS_COUNT,
} from "@/lib/constants/schools";
import type { TournamentCategory } from "@/lib/types/database";

export const categorySchema = z.enum(["UP", "HS"]);

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

export const phoneSchema = z
  .string()
  .trim()
  .transform(normalizeIndianPhone)
  .refine((val) => /^[6-9][0-9]{9}$/.test(val), {
    message: "Enter a valid 10-digit mobile number (e.g. 9847012345).",
  });

export const accessPasswordSchema = z.object({
  password: z
    .string()
    .min(1, "Please enter the access password.")
    .max(200, "Password is too long."),
});

export const acceptTermsSchema = z.object({
  accepted: z.literal(true, {
    message: "You must accept the terms and conditions to continue.",
  }),
});

export const playerEntrySchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  name: z
    .string()
    .trim()
    .min(2, "Player name is required (at least 2 characters).")
    .max(120, "Player name must be 120 characters or fewer."),
  class: z
    .union([z.number(), z.string()])
    .transform((v) => Number(v))
    .refine((v) => Number.isInteger(v) && v >= 5 && v <= 10, {
      message: "Select a valid class.",
    }),
  division: z
    .string()
    .trim()
    .min(1, "Division is required.")
    .max(20, "Division is too long.")
    .transform((v) => v.toUpperCase()),
  register_number: z
    .string()
    .trim()
    .min(1, "Register number is required.")
    .max(40, "Register number is too long."),
  player_type: z.enum(["starting", "substitute"]),
});

export function createRegistrationSchema(category: TournamentCategory) {
  const allowedClasses = ELIGIBLE_CLASSES[category];

  return z
    .object({
      category: z.literal(category),
      school_id: z.string().uuid("Please select a school from the list."),
      escorting_teacher_name: z
        .string()
        .trim()
        .min(2, "Escorting teacher name is required.")
        .max(120, "Teacher name must be 120 characters or fewer."),
      escorting_teacher_phone: phoneSchema,
      terms_accepted: z.literal(true, {
        message: "Tournament terms must be accepted.",
      }),
      final_confirmation: z.literal(true, {
        message: "Please confirm all details match Sampoorna records.",
      }),
      starting_players: z
        .array(playerEntrySchema)
        .length(
          STARTING_PLAYERS_COUNT,
          `Exactly ${STARTING_PLAYERS_COUNT} starting players are required.`
        ),
      substitute_players: z
        .array(playerEntrySchema)
        .max(
          MAX_SUBSTITUTES_COUNT,
          `Maximum ${MAX_SUBSTITUTES_COUNT} substitutes are allowed.`
        ),
    })
    .superRefine((data, ctx) => {
      const seenRegNumbers = new Map<string, string>();

      data.starting_players.forEach((player, idx) => {
        if (!allowedClasses.includes(player.class)) {
          ctx.addIssue({
            code: "custom",
            path: ["starting_players", idx, "class"],
            message: `${category} players must be in class ${allowedClasses.join(", ")}.`,
          });
        }
        if (player.player_type !== "starting") {
          ctx.addIssue({
            code: "custom",
            path: ["starting_players", idx, "player_type"],
            message: "Invalid starting player type.",
          });
        }
        const key = player.register_number.trim().toLowerCase();
        if (key) {
          if (seenRegNumbers.has(key)) {
            ctx.addIssue({
              code: "custom",
              path: ["starting_players", idx, "register_number"],
              message: `Duplicate register number (already used by ${seenRegNumbers.get(key)}).`,
            });
          } else {
            seenRegNumbers.set(key, `Starter ${idx + 1}`);
          }
        }
      });

      data.substitute_players.forEach((player, idx) => {
        if (!allowedClasses.includes(player.class)) {
          ctx.addIssue({
            code: "custom",
            path: ["substitute_players", idx, "class"],
            message: `${category} players must be in class ${allowedClasses.join(", ")}.`,
          });
        }
        if (player.player_type !== "substitute") {
          ctx.addIssue({
            code: "custom",
            path: ["substitute_players", idx, "player_type"],
            message: "Invalid substitute player type.",
          });
        }
        const key = player.register_number.trim().toLowerCase();
        if (key) {
          if (seenRegNumbers.has(key)) {
            ctx.addIssue({
              code: "custom",
              path: ["substitute_players", idx, "register_number"],
              message: `Duplicate register number (already used by ${seenRegNumbers.get(key)}).`,
            });
          } else {
            seenRegNumbers.set(key, `Sub ${idx + 1}`);
          }
        }
      });
    });
}

export const registrationPayloadSchema = z.discriminatedUnion("category", [
  createRegistrationSchema("UP"),
  createRegistrationSchema("HS"),
]);

export type PlayerEntryInput = z.input<typeof playerEntrySchema>;
export type PlayerEntryOutput = z.output<typeof playerEntrySchema>;
export type RegistrationPayloadOutput = z.output<typeof registrationPayloadSchema>;
