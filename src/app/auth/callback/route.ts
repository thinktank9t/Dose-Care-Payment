import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabasePublicConfig } from "@/lib/env";
import { safeNextPath } from "@/lib/auth/next-path";
import { OAUTH_NEXT_COOKIE } from "@/lib/auth/session";
import { routing } from "@/i18n/routing";
import { ensureAppUser } from "@/lib/auth/ensure-app-user";

/** Supabase OAuth (PKCE) return leg: exchange the code, set cookies, go on. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const fromQuery = searchParams.get("next");
  const fromCookie = request.cookies.get(OAUTH_NEXT_COOKIE)?.value;
  const next = safeNextPath(
    fromQuery || fromCookie,
    `/${routing.defaultLocale}/account`,
  );

  if (!code) {
    return NextResponse.redirect(`${origin}/${routing.defaultLocale}/sign-in?error=oauth`);
  }

  const response = NextResponse.redirect(`${origin}${next}`);
  response.cookies.set(OAUTH_NEXT_COOKIE, "", { path: "/", maxAge: 0 });

  const { url, anonKey } = supabasePublicConfig();
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${origin}/${routing.defaultLocale}/sign-in?error=oauth`);
  }
  if (data.user) {
    await ensureAppUser(data.user);
  }
  return response;
}
