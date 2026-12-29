import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  REG_SESSION_COOKIE,
  verifyRegistrationSessionToken,
} from "@/lib/security/session";
import { getActiveSchoolsByCategory } from "@/lib/supabase/queries";
import { categorySchema } from "@/lib/validation/registration";

export async function GET(request: Request) {
  const cookieStore = await cookies();
  const session = verifyRegistrationSessionToken(
    cookieStore.get(REG_SESSION_COOKIE)?.value
  );
  if (!session || !session.termsAccepted) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const url = new URL(request.url);
  const parsedCategory = categorySchema.safeParse(url.searchParams.get("category"));
  if (!parsedCategory.success) {
    return NextResponse.json({ error: "Invalid category." }, { status: 400 });
  }

  try {
    const schools = await getActiveSchoolsByCategory(parsedCategory.data);
    return NextResponse.json({ schools });
  } catch {
    return NextResponse.json(
      { error: "Unable to load schools right now." },
      { status: 500 }
    );
  }
}
