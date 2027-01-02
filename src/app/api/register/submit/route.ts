import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import {
  createReceiptCookieToken,
  getCookieOptions,
  RECEIPT_COOKIE,
  RECEIPT_TTL_SECONDS,
  REG_SESSION_COOKIE,
  verifyReceiptCookieToken,
  verifyRegistrationSessionToken,
} from "@/lib/security/session";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getTournamentSettings } from "@/lib/supabase/queries";
import { registrationPayloadSchema } from "@/lib/validation/registration";
import { ML_COPY } from "@/lib/constants/malayalam";

export async function POST(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const limit = await enforceRateLimit(request, "reg_submit", 12, 600);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Too many submission attempts. Please wait ${limit.retryAfterSeconds} seconds.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  const cookieStore = await cookies();
  const session = verifyRegistrationSessionToken(
    cookieStore.get(REG_SESSION_COOKIE)?.value
  );
  if (!session || !session.termsAccepted) {
    return NextResponse.json(
      {
        error:
          "Your registration session expired or terms were not accepted. Please verify the access password again.",
      },
      { status: 401 }
    );
  }

  const { settings } = await getTournamentSettings();
  if (!settings.registration_open) {
    return NextResponse.json(
      { error: ML_COPY.registrationClosedTitle },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = registrationPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please correct the highlighted errors before submitting.",
        fieldErrors: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  const payload = parsed.data;
  const players = [
    ...payload.starting_players.map((p) => ({
      name: p.name,
      class: p.class,
      division: p.division,
      register_number: p.register_number,
      player_type: "starting",
    })),
    ...payload.substitute_players.map((p) => ({
      name: p.name,
      class: p.class,
      division: p.division,
      register_number: p.register_number,
      player_type: "substitute",
    })),
  ];

  try {
    const supabase = getSupabaseAdmin();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase as any).rpc("submit_registration", {
      p_school_id: payload.school_id,
      p_category: payload.category,
      p_teacher_name: payload.escorting_teacher_name,
      p_teacher_phone: payload.escorting_teacher_phone,
      p_terms_accepted: true,
      p_players: players,
    });

    if (error) {
      const msg = error.message || "";
      if (error.code === "23505" || msg.includes("uniq_active_reg_school_cat")) {
        return NextResponse.json(
          { error: ML_COPY.duplicateSchoolError },
          { status: 409 }
        );
      }
      if (msg.includes("REGISTRATION_CLOSED")) {
        return NextResponse.json(
          { error: ML_COPY.registrationClosedTitle },
          { status: 403 }
        );
      }
      if (msg.includes("SCHOOL_DISABLED")) {
        return NextResponse.json(
          { error: "Registration for this school has been disabled by the organizers." },
          { status: 403 }
        );
      }
      if (msg.includes("SCHOOL_NOT_FOUND")) {
        return NextResponse.json(
          { error: "Selected school was not found for this category." },
          { status: 400 }
        );
      }
      if (msg.includes("DUPLICATE_PLAYER_REGISTER_NUMBER")) {
        return NextResponse.json(
          { error: "Duplicate student register numbers are not allowed within a team." },
          { status: 400 }
        );
      }
      return NextResponse.json(
        { error: "Could not save your registration. Please try again." },
        { status: 500 }
      );
    }

    const existingReceipt = verifyReceiptCookieToken(
      cookieStore.get(RECEIPT_COOKIE)?.value
    );
    const updatedNumbers = [
      ...(existingReceipt?.registrationNumbers ?? []),
      String(data.registration_number),
    ];

    const response = NextResponse.json({
      ok: true,
      registration: data,
    });

    response.cookies.set(
      RECEIPT_COOKIE,
      createReceiptCookieToken(updatedNumbers),
      getCookieOptions(RECEIPT_TTL_SECONDS)
    );

    return response;
  } catch {
    return NextResponse.json(
      { error: "Database connection unavailable. Please try again shortly." },
      { status: 500 }
    );
  }
}
