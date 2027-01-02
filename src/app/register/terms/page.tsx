import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  REG_SESSION_COOKIE,
  verifyRegistrationSessionToken,
} from "@/lib/security/session";
import { getTournamentSettings } from "@/lib/supabase/queries";
import { TermsForm } from "@/components/registration/terms-form";

export const dynamic = "force-dynamic";

export default async function RegisterTermsPage() {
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

  return <TermsForm />;
}
