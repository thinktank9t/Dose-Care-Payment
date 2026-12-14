"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { signInWithGoogle, signInWithGoogleCode } from "@/lib/actions/auth";
import { googleWebClientId } from "@/lib/env";
import type { GoogleSignInError } from "@/lib/auth/google-id-token-error";
import { loadGis, randomToken, type GisCodeClient } from "@/lib/auth/google-identity";

/**
 * Drop-in for `<form action={signInWithGoogle}>` around our own Google button.
 *
 * When Google Identity Services is ready, submitting opens Google's popup for
 * DoseCare's own Web client (so Google names our app, not supabase.co) and
 * the returned code is exchanged on the server. The children — the existing
 * button and hidden `next` input — are untouched.
 *
 * Otherwise the form submits as before (Supabase-hosted OAuth redirect): no
 * Web client ID configured (also the e2e fake backend), GIS blocked or not yet
 * loaded, the popup blocked, or the server missing the client secret.
 */
export function GoogleSignInForm({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const t = useTranslations("signIn");
  const clientId = googleWebClientId();
  const formRef = useRef<HTMLFormElement>(null);
  const codeClient = useRef<GisCodeClient | null>(null);
  const nextRef = useRef("");
  const stateRef = useRef("");
  /** Set just before a deliberate submit to the old OAuth action. */
  const useLegacy = useRef(false);
  const [error, setError] = useState<GoogleSignInError | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;

    function fallBack(reason: string) {
      console.warn(`[auth] ${reason}; using Supabase OAuth fallback.`);
      useLegacy.current = true;
      formRef.current?.requestSubmit();
    }

    loadGis()
      .then((oauth2) => {
        if (cancelled) return;
        stateRef.current = randomToken();
        codeClient.current = oauth2.initCodeClient({
          client_id: clientId,
          scope: "openid email profile",
          ux_mode: "popup",
          select_account: true,
          state: stateRef.current,
          callback: (response) => {
            if (response.error || !response.code) {
              // access_denied = the person said no on Google's screen.
              if (response.error !== "access_denied") setError("failed");
              return;
            }
            if (response.state !== stateRef.current) {
              console.error("[auth] Google sign-in state mismatch; ignoring response.");
              setError("failed");
              return;
            }
            const code = response.code;
            startTransition(async () => {
              // Redirects on success; only a failure comes back.
              const result = await signInWithGoogleCode({ code, next: nextRef.current });
              if (!result?.error) return;
              if (result.error === "unconfigured") fallBack("Server has no Google client secret");
              else setError(result.error);
            });
          },
          error_callback: (err) => {
            if (err.type === "popup_closed") return; // cancelled: nothing to say
            if (err.type === "popup_failed_to_open") fallBack("Google popup was blocked");
            else setError("failed");
          },
        });
      })
      .catch((err: unknown) => {
        if (!cancelled) console.warn("[auth] Google Identity Services unavailable:", err);
      });

    return () => {
      cancelled = true;
      codeClient.current = null;
    };
  }, [clientId]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    if (useLegacy.current) {
      useLegacy.current = false;
      return; // let the form post to signInWithGoogle as before
    }
    const client = codeClient.current;
    if (!client) return; // GIS not ready: same full-page OAuth as before
    event.preventDefault();
    setError(null);
    nextRef.current = String(new FormData(event.currentTarget).get("next") ?? "");
    // Must run inside the click's user gesture or the popup is blocked.
    client.requestCode();
  }

  const message =
    error === "audience" ? t("errorAudience") : error ? t("errorOauth") : null;

  return (
    <form
      ref={formRef}
      action={signInWithGoogle}
      onSubmit={onSubmit}
      className={className}
      aria-busy={pending}
    >
      {/* Not a disabled <fieldset>: that would drop the hidden `next` input
          if a pending sign-in falls back to the old form post. */}
      <div className={pending ? "pointer-events-none opacity-60" : undefined}>{children}</div>
      {message ? (
        <p role="alert" className="mt-3 rounded-2xl bg-danger-soft px-4 py-3 text-small text-danger">
          {message}
        </p>
      ) : null}
    </form>
  );
}
