import Link from "next/link";
import { CalendarX2, ArrowLeft } from "lucide-react";
import { getTournamentSettings } from "@/lib/supabase/queries";
import { AccessPasswordForm } from "@/components/registration/access-password-form";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ML_COPY } from "@/lib/constants/malayalam";

export const dynamic = "force-dynamic";

export default async function RegisterAccessPage() {
  const { settings } = await getTournamentSettings();

  if (!settings.registration_open) {
    return (
      <div className="mx-auto my-auto w-full max-w-lg py-10">
        <Card className="p-6 text-center sm:p-8" lang="ml">
          <CardContent className="p-0 space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-error-tint text-error">
              <CalendarX2 className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="font-ml text-xl font-bold text-ink">
              {ML_COPY.registrationClosedTitle}
            </h1>
            <p className="font-ml text-sm text-ink-secondary">
              {ML_COPY.registrationClosedBody}
            </p>
            <Button asChild variant="outline" className="mt-2">
              <Link href="/">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to Home
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <AccessPasswordForm />;
}
