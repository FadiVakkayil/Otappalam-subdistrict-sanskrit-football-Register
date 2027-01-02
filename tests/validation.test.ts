import { describe, expect, it } from "vitest";
import {
  normalizeIndianPhone,
  registrationPayloadSchema,
} from "@/lib/validation/registration";
import { HS_SCHOOLS, UP_SCHOOLS } from "@/lib/constants/schools";
import { isBlankDraftPlayer } from "@/components/registration/player-card";
import {
  paymentStatusSchema,
  tournamentSettingsUpdateSchema,
} from "@/lib/validation/admin";

function makePlayers(count: number, cls: number, type: "starting" | "substitute", offset = 0) {
  return Array.from({ length: count }, (_, i) => ({
    name: `  Student ${type} ${i + 1}  `,
    class: cls,
    division: "a",
    register_number: ` REG-${offset + i + 1} `,
    player_type: type,
  }));
}

describe("Registration Validation & Constants", () => {
  it("preserves exact school counts (23 UP, 10 HS)", () => {
    expect(UP_SCHOOLS).toHaveLength(23);
    expect(HS_SCHOOLS).toHaveLength(10);
    expect(new Set(UP_SCHOOLS).size).toBe(23);
    expect(new Set(HS_SCHOOLS).size).toBe(10);
  });

  it("normalizes Indian mobile numbers cleanly", () => {
    expect(normalizeIndianPhone("+91 98470-12345")).toBe("9847012345");
    expect(normalizeIndianPhone("09847012345")).toBe("9847012345");
    expect(normalizeIndianPhone("9847012345")).toBe("9847012345");
  });

  it("accepts a valid UP squad with 9 starting and 6 substitutes and trims whitespace", () => {
    const res = registrationPayloadSchema.safeParse({
      category: "UP",
      school_id: "11111111-1111-4111-8111-111111111111",
      escorting_teacher_name: "  Ramesh Nair  ",
      escorting_teacher_phone: "+91 98470 12345",
      terms_accepted: true,
      final_confirmation: true,
      starting_players: makePlayers(9, 6, "starting", 0),
      substitute_players: makePlayers(6, 7, "substitute", 100),
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.escorting_teacher_name).toBe("Ramesh Nair");
      expect(res.data.escorting_teacher_phone).toBe("9847012345");
      expect(res.data.starting_players[0].division).toBe("A");
      expect(res.data.starting_players[0].name).toBe("Student starting 1");
    }
  });

  it("rejects fewer than 9 starting players or more than 6 substitutes", () => {
    const tooFewStarters = registrationPayloadSchema.safeParse({
      category: "HS",
      school_id: "11111111-1111-4111-8111-111111111111",
      escorting_teacher_name: "Teacher A",
      escorting_teacher_phone: "9847012345",
      terms_accepted: true,
      final_confirmation: true,
      starting_players: makePlayers(8, 9, "starting"),
      substitute_players: [],
    });
    expect(tooFewStarters.success).toBe(false);

    const tooManySubs = registrationPayloadSchema.safeParse({
      category: "HS",
      school_id: "11111111-1111-4111-8111-111111111111",
      escorting_teacher_name: "Teacher A",
      escorting_teacher_phone: "9847012345",
      terms_accepted: true,
      final_confirmation: true,
      starting_players: makePlayers(9, 9, "starting"),
      substitute_players: makePlayers(7, 10, "substitute", 100),
    });
    expect(tooManySubs.success).toBe(false);
  });

  it("rejects cross-category classes (e.g. class 8 in UP or class 6 in HS)", () => {
    const wrongClassUP = registrationPayloadSchema.safeParse({
      category: "UP",
      school_id: "11111111-1111-4111-8111-111111111111",
      escorting_teacher_name: "Teacher A",
      escorting_teacher_phone: "9847012345",
      terms_accepted: true,
      final_confirmation: true,
      starting_players: makePlayers(9, 8, "starting"),
      substitute_players: [],
    });
    expect(wrongClassUP.success).toBe(false);

    const wrongClassHS = registrationPayloadSchema.safeParse({
      category: "HS",
      school_id: "11111111-1111-4111-8111-111111111111",
      escorting_teacher_name: "Teacher A",
      escorting_teacher_phone: "9847012345",
      terms_accepted: true,
      final_confirmation: true,
      starting_players: makePlayers(9, 6, "starting"),
      substitute_players: [],
    });
    expect(wrongClassHS.success).toBe(false);
  });

  it("rejects duplicate register numbers case-insensitively across starters and substitutes", () => {
    const starters = makePlayers(9, 6, "starting", 0);
    const subs = makePlayers(1, 7, "substitute", 50);
    subs[0].register_number = "reg-1"; // collides with REG-1

    const res = registrationPayloadSchema.safeParse({
      category: "UP",
      school_id: "11111111-1111-4111-8111-111111111111",
      escorting_teacher_name: "Teacher A",
      escorting_teacher_phone: "9847012345",
      terms_accepted: true,
      final_confirmation: true,
      starting_players: starters,
      substitute_players: subs,
    });
    expect(res.success).toBe(false);
  });

  it("detects blank vs partially filled optional substitute slots cleanly", () => {
    expect(
      isBlankDraftPlayer({
        name: "  ",
        class: "",
        division: " ",
        register_number: "",
        player_type: "substitute",
      })
    ).toBe(true);

    expect(
      isBlankDraftPlayer({
        name: "Arjun",
        class: "",
        division: "",
        register_number: "",
        player_type: "substitute",
      })
    ).toBe(false);
  });

  it("validates payment status values strictly", () => {
    expect(paymentStatusSchema.safeParse("paid").success).toBe(true);
    expect(paymentStatusSchema.safeParse("unpaid").success).toBe(true);
    expect(paymentStatusSchema.safeParse("partial").success).toBe(false);
    expect(paymentStatusSchema.safeParse("").success).toBe(false);
  });

  it("validates tournament registration_open toggle payloads", () => {
    expect(
      tournamentSettingsUpdateSchema.safeParse({ registration_open: false })
        .success
    ).toBe(true);
    expect(
      tournamentSettingsUpdateSchema.safeParse({ registration_open: true })
        .success
    ).toBe(true);
    expect(
      tournamentSettingsUpdateSchema.safeParse({ registration_open: "closed" })
        .success
    ).toBe(false);
  });
});
