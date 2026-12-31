import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "./env";
import { sessionNeedsMfa } from "./security";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/transactions",
  "/calendar",
  "/recurring",
  "/budgets",
  "/accounts",
  "/reports",
  "/categories",
  "/settings",
  "/admin",
];

const PROTECTED_API_PREFIXES = ["/api/admin", "/api/transactions", "/api/chat"];

const AUTH_ROUTES = ["/login", "/signup"];

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  if (!isSupabaseConfigured()) {
    return supabaseResponse;
  }

  const pathname = request.nextUrl.pathname;
  const authHeader = request.headers.get("authorization");
  if (
    pathname === "/api/chat" &&
    (request.method === "OPTIONS" ||
      (authHeader && authHeader.toLowerCase().startsWith("bearer ")))
  ) {
    // Mobile / Expo Web clients authenticate with a Bearer JWT; the route
    // handler validates CORS, the token, and MFA AAL2 status directly.
    return supabaseResponse;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // IMPORTANT: Always use getUser() to validate the JWT on the server.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const isProtectedApi = PROTECTED_API_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const isAuthPage = AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
  const isMfaPage = pathname === "/mfa-verify";

  if (isProtectedApi && !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if ((isProtected || isMfaPage) && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (user && (isProtected || isProtectedApi || isAuthPage || isMfaPage)) {
    const needsMfa = await sessionNeedsMfa(supabase);

    if (needsMfa && isProtectedApi) {
      return NextResponse.json(
        { error: "Two-factor verification required" },
        { status: 403 }
      );
    }

    if (needsMfa && isProtected) {
      const url = request.nextUrl.clone();
      url.pathname = "/mfa-verify";
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }

    if (!needsMfa && isMfaPage) {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      url.search = "";
      return NextResponse.redirect(url);
    }

    if (isAuthPage) {
      const url = request.nextUrl.clone();
      url.pathname = needsMfa ? "/mfa-verify" : "/dashboard";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}
