import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  REG_SESSION_COOKIE,
  verifyRegistrationSessionToken,
} from "@/lib/security/session";
import { getActiveSchoolsByCategory, getTournamentSettings } from "@/lib/supabase/queries";
import { RegistrationFormClient } from "@/components/registration/registration-form-client";

export const dynamic = "force-dynamic";

export default async function RegisterFormPage() {
  const { settings } = await getTournamentSettings();
  if (!settings.registration_open) {
    redirect("/");
  }

  const cookieStore = await cookies();
  const session = verifyRegistrationSessionToken(
    cookieStore.get(REG_SESSION_COOKIE)?.value
  );
  if (!session) {
    redirect("/register/access");
  }
  if (!session.termsAccepted) {
    redirect("/register/terms");
  }
  if (!session.category) {
    redirect("/register/category");
  }

  const schools = await getActiveSchoolsByCategory(session.category);

  return (
    <RegistrationFormClient
      category={session.category}
      initialSchools={schools}
    />
  );
}
