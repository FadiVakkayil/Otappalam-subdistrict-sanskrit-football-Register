import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  REG_SESSION_COOKIE,
  verifyRegistrationSessionToken,
} from "@/lib/security/session";
import { CategorySelector } from "@/components/registration/category-selector";

export const dynamic = "force-dynamic";

export default async function RegisterCategoryPage() {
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

  return <CategorySelector initialCategory={session.category} />;
}
