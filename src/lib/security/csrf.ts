import { NextResponse } from "next/server";

/**
 * Verifies same-origin requests for custom mutating API route handlers (CSRF defense).
 */
export function verifySameOrigin(request: Request): NextResponse | null {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return null;
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    // Allow non-browser server-to-server calls without Origin only if sec-fetch-site isn't cross-site
    const fetchSite = request.headers.get("sec-fetch-site");
    if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
      return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
    }
    return null;
  }

  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  let originHost: string | null = null;
  try {
    originHost = new URL(origin).host;
  } catch {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  if (host && originHost === host) {
    return null;
  }

  const configuredSite = process.env.NEXT_PUBLIC_SITE_URL;
  if (configuredSite) {
    try {
      if (originHost === new URL(configuredSite).host) {
        return null;
      }
    } catch {
      // Ignore malformed env var
    }
  }

  return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
}
