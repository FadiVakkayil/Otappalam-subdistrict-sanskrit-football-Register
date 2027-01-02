import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { verifySameOrigin } from "@/lib/security/csrf";
import {
  createRegistrationSessionToken,
  getCookieOptions,
  REG_SESSION_COOKIE,
  REG_SESSION_TTL_SECONDS,
  verifyRegistrationSessionToken,
} from "@/lib/security/session";
import { getTournamentSettings } from "@/lib/supabase/queries";
import { categorySchema } from "@/lib/validation/registration";
import { ML_COPY } from "@/lib/constants/malayalam";

const bodySchema = z.object({
  category: categorySchema,
});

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
  if (!session || !session.termsAccepted) {
    return NextResponse.json(
      { error: "Please complete access verification and accept terms first." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid category." }, { status: 400 });
  }

  const token = createRegistrationSessionToken({
    verified: true,
    termsAccepted: true,
    category: parsed.data.category,
  });

  const response = NextResponse.json({ ok: true, category: parsed.data.category });
  response.cookies.set(
    REG_SESSION_COOKIE,
    token,
    getCookieOptions(REG_SESSION_TTL_SECONDS)
  );
  return response;
}
