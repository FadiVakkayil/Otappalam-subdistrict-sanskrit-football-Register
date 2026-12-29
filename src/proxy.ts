import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  const { pathname } = request.nextUrl;

  // Refresh Supabase SSR session cookies on /admin routes (excluding login)
  if (pathname.startsWith("/admin")) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (supabaseUrl && anonKey) {
      const supabase = createServerClient(supabaseUrl, anonKey, {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            for (const { name, value } of cookiesToSet) {
              request.cookies.set(name, value);
            }
            response = NextResponse.next({ request });
            for (const { name, value, options } of cookiesToSet) {
              response.cookies.set(name, value, options);
            }
          },
        },
      });

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user && pathname !== "/admin/login") {
        const loginUrl = request.nextUrl.clone();
        loginUrl.pathname = "/admin/login";
        loginUrl.search = "";
        return NextResponse.redirect(loginUrl);
      }
    } else if (pathname !== "/admin/login") {
      // Allow reaching login page cleanly when Supabase env vars are not yet populated
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/admin/login";
      return NextResponse.redirect(loginUrl);
    }
  }

  // Fast-path redirect on gated registration steps when access cookie is missing
  // (Every page & API handler also cryptographically verifies the HMAC signature & terms flag.)
  const gatedRegSteps = [
    "/register/terms",
    "/register/category",
    "/register/form",
    "/register/review",
  ];
  if (gatedRegSteps.some((step) => pathname.startsWith(step))) {
    const hasCookie = request.cookies.has("sft_reg_access");
    if (!hasCookie) {
      const accessUrl = request.nextUrl.clone();
      accessUrl.pathname = "/register/access";
      accessUrl.search = "";
      return NextResponse.redirect(accessUrl);
    }
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/register/:path*"],
};
