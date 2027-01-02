import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import {
  createRegistrationSessionToken,
  getCookieOptions,
  REG_SESSION_COOKIE,
  REG_SESSION_TTL_SECONDS,
  verifyRegistrationSessionToken,
} from "@/lib/security/session";
import { getTournamentSettings } from "@/lib/supabase/queries";
import { acceptTermsSchema } from "@/lib/validation/registration";
import { ML_COPY } from "@/lib/constants/malayalam";

export async function POST(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const { settings } = await getTournamentSettings();
  if (!settings.registration_open) {
    return NextResponse.json(
      { error: ML_COPY.registrationClosedTitle },
      { status: 403 }
    );
  }

  const cookieStore = await cookies();
  const session = verifyRegistrationSessionToken(
    cookieStore.get(REG_SESSION_COOKIE)?.value
  );
  if (!session) {
    return NextResponse.json(
      { error: "Please verify the access password first." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = acceptTermsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: ML_COPY.termsRequired },
      { status: 400 }
    );
  }

  const token = createRegistrationSessionToken({
    verified: true,
    termsAccepted: true,
    category: session.category,
  });

  const response = NextResponse.json({ ok: true });
  response.cookies.set(
    REG_SESSION_COOKIE,
    token,
    getCookieOptions(REG_SESSION_TTL_SECONDS)
  );
  return response;
}
