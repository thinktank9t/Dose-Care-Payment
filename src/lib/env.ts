/**
 * Central place for environment access. Public values are inlined by Next at
 * build time; secrets are only ever read on the server.
 */

export type BkashAccountType = "personal" | "merchant";
export type BkashMethod = "send_money" | "payment";

function stripSlash(url: string): string {
  return url.replace(/\/$/, "");
}

function isLoopback(hostOrUrl: string): boolean {
  return /^(https?:\/\/)?(localhost|127\.0\.0\.1)(:|\/|$)/i.test(hostOrUrl);
}

/**
 * Canonical public site URL from env / Vercel. For Google OAuth redirects use
 * the request Host in the server action — never rely on a localhost default.
 */
export function siteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured && !(process.env.VERCEL && isLoopback(configured))) {
    return stripSlash(configured);
  }
  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) return stripSlash(`https://${vercelProd}`);
  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) return stripSlash(`https://${vercelUrl}`);
  return stripSlash(configured || "http://localhost:3000");
}

export function supportEmail(): string {
  return process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@dose-care.com";
}

/**
 * Stand-in listing used until the Android app is published. It is a real,
 * well-formed Play Store URL so the QR code on the landing page encodes
 * something scannable — it just does not resolve to a listing yet.
 */
export const PLAY_STORE_PLACEHOLDER =
  "https://play.google.com/store/apps/details?id=com.dosecare.app";

/**
 * Where "Get it on Google Play" points. Set NEXT_PUBLIC_PLAY_STORE_URL once
 * the listing is live and both the button and the QR code follow — there is
 * nothing else to change.
 */
export function playStore(): { url: string; isPlaceholder: boolean } {
  const url = process.env.NEXT_PUBLIC_PLAY_STORE_URL?.trim();
  return url
    ? { url, isPlaceholder: false }
    : { url: PLAY_STORE_PLACEHOLDER, isPlaceholder: true };
}

/**
 * Premium checkout stays closed while the Play Store app is coming soon.
 * Set NEXT_PUBLIC_PREMIUM_OPEN=1 when the listing is live.
 * The Playwright fake backend keeps checkout open so the payment suite still
 * runs.
 */
export function premiumComingSoon(): boolean {
  if (isFakeBackend()) return false;
  return process.env.NEXT_PUBLIC_PREMIUM_OPEN?.trim() !== "1";
}

/**
 * DoseCare's Google OAuth *Web* client ID (public; never the secret). Same
 * value the Android app passes as `serverClientId` for that environment.
 * Empty → the sign-in buttons fall back to Supabase-hosted OAuth.
 * Literal read so Next inlines it into browser code.
 */
export function googleWebClientId(): string {
  return (process.env.NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "").trim();
}

export function bkashConfig() {
  const accountType = process.env.NEXT_PUBLIC_BKASH_ACCOUNT_TYPE;
  const method = process.env.NEXT_PUBLIC_BKASH_METHOD;
  return {
    // Empty when unset: the pay page then refuses to show payment steps.
    number: process.env.NEXT_PUBLIC_BKASH_NUMBER?.trim() || "",
    accountType: (accountType === "merchant"
      ? "merchant"
      : "personal") as BkashAccountType,
    method: (method === "payment" ? "payment" : "send_money") as BkashMethod,
  };
}

/**
 * Test-only in-memory backend. Refused outright on a production Vercel
 * deployment so a stray env var can never disable real auth.
 */
export function isFakeBackend(): boolean {
  if (process.env.E2E_FAKE_BACKEND !== "1") return false;
  if (process.env.VERCEL_ENV === "production") return false;
  return true;
}

/**
 * Read at request time. A direct `process.env.NAME` access is baked into the
 * server bundle at build, so a later Vercel env change never reaches production.
 */
function readEnv(name: string): string {
  return (process.env[name] ?? "").trim();
}

/**
 * Secret of DoseCare's Google OAuth Web client (the one in
 * NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID). Server-only: used to swap the sign-in
 * popup's code for an ID token. Empty → sign-in falls back to Supabase OAuth.
 */
export function googleClientSecret(): string {
  return readEnv("GOOGLE_CLIENT_SECRET");
}

export function serviceRoleKey(): string {
  const key = readEnv("SUPABASE_SERVICE_ROLE_KEY");
  if (!key) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is not set. It is required on the server.",
    );
  }
  return key;
}

/**
 * The two Supabase projects. Production must use Prod, every other
 * environment must use Dev — a crossed deploy once pointed the live site at
 * the Dev database (scripts/fix-production-oauth.ps1), so this is enforced
 * rather than documented.
 */
export const SUPABASE_PROJECT_REFS = {
  prod: "zonvummielhetzcyootb",
  dev: "ikqztmmyltuuacjnqmie",
} as const;

export function supabaseProjectRef(url: string): string | null {
  return url.match(/https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1] ?? null;
}

/** Throws when the resolved project does not match the deploy environment. */
function assertProjectMatchesEnvironment(url: string): void {
  const vercelEnv = process.env.VERCEL_ENV;
  if (!vercelEnv) return; // local: whatever .env.local says
  const ref = supabaseProjectRef(url);
  const expected =
    vercelEnv === "production"
      ? SUPABASE_PROJECT_REFS.prod
      : SUPABASE_PROJECT_REFS.dev;
  if (ref !== expected) {
    throw new Error(
      `Supabase project mismatch: VERCEL_ENV=${vercelEnv} requires project ` +
        `${expected} but NEXT_PUBLIC_SUPABASE_URL resolves to ${ref ?? "none"}.`,
    );
  }
}

export function supabasePublicConfig() {
  // Must stay literal `process.env.NEXT_PUBLIC_…` reads: Next only inlines
  // public values into browser code when written out like this. A dynamic
  // read (readEnv) is always empty in the browser, which broke every
  // client-side Supabase call (e.g. the plan list on Get Premium).
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  if (!url || !anonKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set.",
    );
  }
  assertProjectMatchesEnvironment(url);
  return { url, anonKey };
}
