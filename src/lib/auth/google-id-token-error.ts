/**
 * Why a Google sign-in failed, in terms the UI can act on.
 * - "unconfigured": the server has no Web client ID or secret → the button
 *   falls back to Supabase-hosted OAuth.
 * - "audience": the Web client ID is missing from Supabase → Authentication →
 *   Providers → Google → Client IDs ("Unacceptable audience in id_token").
 * - "failed": anything else.
 */
export type GoogleSignInError = "unconfigured" | "audience" | "failed";

/** Maps a Supabase Auth error message to a reason. */
export function classifyIdTokenError(message: string | null | undefined): GoogleSignInError {
  return (message ?? "").toLowerCase().includes("audience") ? "audience" : "failed";
}
