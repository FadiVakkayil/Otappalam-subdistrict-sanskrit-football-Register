import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { requireAdminApi } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { saveBracketSchema } from "@/lib/validation/tournament";

export async function POST(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const { admin, errorResponse } = await requireAdminApi([
    "super_admin",
    "admin",
  ]);
  if (errorResponse) return errorResponse;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = saveBracketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid bracket data.",
      },
      { status: 400 }
    );
  }

  // Validate no team appears twice in Round 1
  const r1Teams = new Set<string>();
  const r1Matches = parsed.data.matches.filter((m) => m.round_number === 1);
  for (const m of r1Matches) {
    if (m.team_a_registration_id) {
      if (r1Teams.has(m.team_a_registration_id)) {
        return NextResponse.json(
          { error: "A team cannot appear more than once in Round 1." },
          { status: 400 }
        );
      }
      r1Teams.add(m.team_a_registration_id);
    }
    if (m.team_b_registration_id) {
      if (r1Teams.has(m.team_b_registration_id)) {
        return NextResponse.json(
          { error: "A team cannot appear more than once in Round 1." },
          { status: 400 }
        );
      }
      r1Teams.add(m.team_b_registration_id);
    }
  }

  if (r1Teams.size < 2) {
    return NextResponse.json(
      { error: "At least 2 teams are required to generate fixtures." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();

  // Fixtures are immutable once saved: never allow replacing or manually editing existing brackets.
  const { count: existingCount, error: countErr } = await supabase
    .from("matches")
    .select("id", { count: "exact", head: true })
    .eq("category", parsed.data.category);

  if (countErr) {
    return NextResponse.json(
      { error: "Could not verify existing fixtures." },
      { status: 500 }
    );
  }

  if ((existingCount ?? 0) > 0 || parsed.data.replace_unstarted) {
    return NextResponse.json(
      {
        error:
          "Fixtures for this category are already saved and locked. Existing fixtures cannot be edited or replaced.",
      },
      { status: 409 }
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc("save_knockout_bracket", {
    p_category: parsed.data.category,
    p_matches: parsed.data.matches,
    p_replace_unstarted: false,
    p_admin_user_id: admin.id,
  });

  if (error) {
    const msg = error.message || "";
    if (msg.includes("BRACKET_LOCKED_MATCHES_STARTED")) {
      return NextResponse.json(
        {
          error:
            "Bracket is locked because one or more matches have already started or completed.",
        },
        { status: 409 }
      );
    }
    if (msg.includes("BRACKET_ALREADY_EXISTS")) {
      return NextResponse.json(
        {
          error:
            "A bracket already exists for this category. Confirm replacement to regenerate unstarted fixtures.",
        },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Could not save knockout bracket." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, result: data });
}
