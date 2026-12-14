"use server";

import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { getLocale } from "next-intl/server";
import { googleClientSecret, googleWebClientId, isFakeBackend, siteUrl } from "@/lib/env";
import { safeNextPath } from "@/lib/auth/next-path";
import { FAKE_SESSION_COOKIE, OAUTH_NEXT_COOKIE } from "@/lib/auth/session";
import { encodeFakeSession } from "@/lib/auth/fake-identities";
import { ensureAppUser } from "@/lib/auth/ensure-app-user";
import {
  classifyIdTokenError,
  type GoogleSignInError,
} from "@/lib/auth/google-id-token-error";
import { exchangeGoogleCode } from "@/lib/auth/google-token";

/** Origin the user actually opened (prod/dev), not a stale env localhost. */
async function oauthOrigin(): Promise<string> {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "")
    .split(",")[0]
    .trim();
  if (host) {
    const loopback = /^(localhost|127\.0\.0\.1)(:|$)/i.test(host);
    const proto = (
      h.get("x-forwarded-proto") ?? (loopback ? "http" : "https")
    )
      .split(",")[0]
      .trim();
    return `${proto}://${host}`;
  }
  return siteUrl();
}

/**
 * Google sign-in via Supabase-hosted OAuth (PKCE). `next` is a locale-less
 * path. Web fallback only, used when Google Identity Services cannot load
 * (see GoogleSignInForm): Google then shows "continue to …supabase.co".
 */
export async function signInWithGoogle(formData: FormData) {
  const next = safeNextPath(String(formData.get("next") ?? ""));
  const locale = await getLocale();
  const afterAuth = `/${locale}${next}`;
  // Exact callback URL (no query). Host from the live request so
  // www.dose-care.com never redirects to localhost after Google.
  // Supabase Redirect URLs must allow this origin; Google Cloud must allow
  // Supabase's /auth/v1/callback.
  const callback = `${await oauthOrigin()}/auth/callback`;

  const jar = await cookies();
  jar.set(OAUTH_NEXT_COOKIE, afterAuth, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 10,
  });

  if (isFakeBackend()) {
    // Test-only: the "Google" button signs in a fixed test user.
    jar.set(FAKE_SESSION_COOKIE, encodeFakeSession("user"), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
    redirect(afterAuth);
  }

  const { supabaseServer } = await import("@/lib/supabase/server");
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: callback,
      queryParams: { access_type: "offline", prompt: "select_account" },
    },
  });
  if (error || !data.url) {
    redirect(`/${locale}/sign-in?error=oauth`);
  }
  redirect(data.url);
}

/**
 * Web Google sign-in with our own button. The button opens Google's popup for
 * DoseCare's own Web client (so Google names our app, not supabase.co) and
 * posts the authorization code here. The code is swapped for an ID token with
 * the client secret, then exchanged on the cookie-bound Supabase client: the
 * same session cookies, user row and `next` redirect as the OAuth callback.
 * On success this redirects; otherwise it returns a reason.
 */
export async function signInWithGoogleCode(input: {
  code: string;
  next: string;
}): Promise<{ error: GoogleSignInError }> {
  const code = typeof input?.code === "string" ? input.code : "";
  if (!code) return { error: "failed" };

  const next = safeNextPath(String(input.next ?? ""));
  const locale = await getLocale();
  const afterAuth = `/${locale}${next}`;

  if (isFakeBackend()) {
    (await cookies()).set(FAKE_SESSION_COOKIE, encodeFakeSession("user"), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
    redirect(afterAuth);
  }

  const clientId = googleWebClientId();
  const clientSecret = googleClientSecret();
  if (!clientId || !clientSecret) {
    console.error("[auth] GOOGLE_CLIENT_SECRET or NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID is not set.");
    return { error: "unconfigured" };
  }

  const exchanged = await exchangeGoogleCode({ code, clientId, clientSecret });
  if ("error" in exchanged) {
    console.error("[auth] Google code exchange failed:", exchanged.error);
    return { error: "failed" };
  }

  const { supabaseServer } = await import("@/lib/supabase/server");
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: "google",
    token: exchanged.tokens.idToken,
    ...(exchanged.tokens.accessToken ? { access_token: exchanged.tokens.accessToken } : {}),
  });
  if (error || !data.user) {
    const reason = classifyIdTokenError(error?.message);
    console.error(`[auth] Supabase Google sign-in failed (${reason}):`, error?.message);
    return { error: reason };
  }
  await ensureAppUser(data.user);
  // Outside any try/catch: redirect() works by throwing.
  redirect(afterAuth);
}

export async function signOut() {
  const locale = await getLocale();
  if (isFakeBackend()) {
    (await cookies()).delete(FAKE_SESSION_COOKIE);
  } else {
    const { supabaseServer } = await import("@/lib/supabase/server");
    const supabase = await supabaseServer();
    await supabase.auth.signOut();
  }
  redirect(`/${locale}/sign-in`);
}
