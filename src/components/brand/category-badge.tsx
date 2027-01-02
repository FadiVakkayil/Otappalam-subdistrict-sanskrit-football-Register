import React from "react";
import { Badge } from "@/components/ui/badge";
import type {
  MatchStatus,
  PaymentStatus,
  RegistrationStatus,
  TournamentCategory,
} from "@/lib/types/database";

export function CategoryBadge({
  category,
  showMalayalam = false,
}: {
  category: TournamentCategory;
  showMalayalam?: boolean;
}) {
  if (category === "UP") {
    return (
      <Badge variant="default">
        {showMalayalam ? "UP · ഉപപ്രാഥമികം" : "Upper Primary"}
      </Badge>
    );
  }
  return (
    <Badge className="border-[#9CCCF8] bg-[#E0F0FF] text-[#175EA8]">
      {showMalayalam ? "HS · ഹൈസ്കൂൾ" : "High School"}
    </Badge>
  );
}

export function RegistrationStatusBadge({
  status,
}: {
  status: RegistrationStatus;
}) {
  switch (status) {
    case "approved":
      return <Badge variant="success">Approved</Badge>;
    case "rejected":
      return <Badge variant="error">Rejected</Badge>;
    default:
      return <Badge variant="warning">Pending</Badge>;
  }
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  if (status === "paid") {
    return <Badge variant="success">Paid</Badge>;
  }
  return <Badge variant="error">Not Paid</Badge>;
}

export function MatchStatusBadge({ status }: { status: MatchStatus }) {
  switch (status) {
    case "live":
      return (
        <Badge variant="live">
          <span
            className="h-1.5 w-1.5 rounded-full bg-error animate-pulse"
            aria-hidden="true"
          />
          Live
        </Badge>
      );
    case "paused":
      return <Badge variant="warning">Paused</Badge>;
    case "completed":
      return <Badge variant="success">Completed</Badge>;
    case "bye":
      return <Badge variant="neutral">BYE</Badge>;
    default:
      return <Badge variant="default">Scheduled</Badge>;
  }
}
