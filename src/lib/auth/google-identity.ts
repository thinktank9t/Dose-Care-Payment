"use client";

/**
 * The slice of Google Identity Services (accounts.google.com/gsi/client) we
 * use: the OAuth 2.0 authorization-code client in popup mode. It lets our own
 * button open Google's account chooser for DoseCare's Web client.
 */
export type GisCodeResponse = {
  code?: string;
  state?: string;
  error?: string;
  error_description?: string;
};

export type GisCodeError = {
  type: "popup_failed_to_open" | "popup_closed" | "unknown";
  message?: string;
};

export type GisCodeClient = { requestCode(): void };

type GisOauth2Api = {
  initCodeClient(config: {
    client_id: string;
    scope: string;
    ux_mode: "popup";
    callback: (response: GisCodeResponse) => void;
    error_callback?: (error: GisCodeError) => void;
    state?: string;
    select_account?: boolean;
  }): GisCodeClient;
};

declare global {
  interface Window {
    google?: { accounts?: { oauth2?: GisOauth2Api } };
  }
}

const GIS_SRC = "https://accounts.google.com/gsi/client";
const LOAD_TIMEOUT_MS = 10_000;

let loading: Promise<GisOauth2Api> | null = null;

/**
 * Loads the GIS script once per page, the first time a sign-in button shows.
 * Rejects on a network error, a blocker (privacy extensions often block
 * accounts.google.com) or a timeout; a later call retries.
 */
export function loadGis(): Promise<GisOauth2Api> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google Identity Services is browser-only"));
  }
  const ready = window.google?.accounts?.oauth2;
  if (ready) return Promise.resolve(ready);
  if (loading) return loading;

  loading = new Promise<GisOauth2Api>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GIS_SRC;
    script.async = true;
    script.defer = true;
    const timer = window.setTimeout(() => fail(new Error("GIS load timed out")), LOAD_TIMEOUT_MS);
    function fail(err: Error) {
      window.clearTimeout(timer);
      script.remove();
      loading = null;
      reject(err);
    }
    script.onload = () => {
      window.clearTimeout(timer);
      const api = window.google?.accounts?.oauth2;
      if (api) resolve(api);
      else fail(new Error("GIS loaded without google.accounts.oauth2"));
    };
    script.onerror = () => fail(new Error("GIS script failed to load"));
    document.head.appendChild(script);
  });
  return loading;
}

/** Random hex string (default 32 bytes) for the OAuth `state` check. */
export function randomToken(bytes = 32): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
