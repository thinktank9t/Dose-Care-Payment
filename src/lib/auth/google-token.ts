/**
 * Swaps a Google authorization code (from the GIS popup) for tokens at
 * Google's token endpoint. Needs the Web client's secret, so it is only ever
 * called from server code (the sign-in server action).
 */
export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";

/** Form body for the exchange. Popup-mode codes use redirect_uri "postmessage". */
export function googleTokenRequestBody(input: {
  code: string;
  clientId: string;
  clientSecret: string;
}): URLSearchParams {
  return new URLSearchParams({
    code: input.code,
    client_id: input.clientId,
    client_secret: input.clientSecret,
    redirect_uri: "postmessage",
    grant_type: "authorization_code",
  });
}

export type GoogleTokens = { idToken: string; accessToken: string | null };

export async function exchangeGoogleCode(input: {
  code: string;
  clientId: string;
  clientSecret: string;
}): Promise<{ tokens: GoogleTokens } | { error: string }> {
  let res: Response;
  try {
    res = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: googleTokenRequestBody(input),
      cache: "no-store",
    });
  } catch (err) {
    return { error: `token request failed: ${String(err)}` };
  }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  const idToken = typeof body?.id_token === "string" ? body.id_token : "";
  if (!res.ok || !idToken) {
    const reason =
      (typeof body?.error_description === "string" && body.error_description) ||
      (typeof body?.error === "string" && body.error) ||
      `HTTP ${res.status}`;
    return { error: reason };
  }
  return {
    tokens: {
      idToken,
      accessToken: typeof body?.access_token === "string" ? body.access_token : null,
    },
  };
}
