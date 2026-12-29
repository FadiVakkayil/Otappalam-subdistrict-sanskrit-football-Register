import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import {
  constantTimePasswordEquals,
  createRegistrationSessionToken,
  getCookieOptions,
  REG_SESSION_COOKIE,
  REG_SESSION_TTL_SECONDS,
} from "@/lib/security/session";
import { getTournamentSettings } from "@/lib/supabase/queries";
import { accessPasswordSchema } from "@/lib/validation/registration";
import { ML_COPY } from "@/lib/constants/malayalam";

export async function POST(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const limit = await enforceRateLimit(request, "reg_access", 8, 900);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Too many failed attempts. Please wait ${limit.retryAfterSeconds} seconds and try again.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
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

  const parsed = accessPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Enter the access password." },
      { status: 400 }
    );
  }

  const expectedPassword = process.env.REGISTRATION_ACCESS_PASSWORD;
  if (!expectedPassword) {
    return NextResponse.json(
      { error: "Registration access is not configured on the server." },
      { status: 503 }
    );
  }

  if (!constantTimePasswordEquals(parsed.data.password, expectedPassword)) {
    return NextResponse.json(
      { error: ML_COPY.passwordInvalid },
      { status: 401 }
    );
  }

  const token = createRegistrationSessionToken({
    verified: true,
    termsAccepted: false,
  });

  const response = NextResponse.json({ ok: true });
  response.cookies.set(
    REG_SESSION_COOKIE,
    token,
    getCookieOptions(REG_SESSION_TTL_SECONDS)
  );
  return response;
}
