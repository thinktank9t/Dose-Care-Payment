"use client";

import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { GoogleMark } from "@/components/GoogleMark";
import { GoogleSignInForm } from "@/components/GoogleSignInForm";
import { daysRemaining, inviteGate } from "@/lib/entitlement";
import { formatDate, formatNumber } from "@/lib/format";
import { Sheet } from "./chrome";
import { useCare } from "./store";

type GateMode = "sign" | "premium" | "trial" | "full";

/** Sign-in, Premium checkout, or the trial-caregiver confirm. */
export function useFeatureGate(next: string) {
  const { entitlement, profile } = useCare();
  const [mode, setMode] = useState<GateMode | null>(null);
  const pending = useRef<(() => void) | null>(null);

  function close() {
    pending.current = null;
    setMode(null);
  }

  function signedIn() {
    if (profile.signedIn && entitlement.confirmed) return true;
    setMode("sign");
    return false;
  }

  /** Prescriptions and PDF. Opens the matching sheet and returns false when locked. */
  function allowPremium() {
    if (!signedIn()) return false;
    if (entitlement.state === "premium") return true;
    setMode("premium");
    return false;
  }

  /**
   * A caregiver already on the account opens the one-person limit.
   * Otherwise free goes to checkout, a trial warns first, and Premium runs.
   */
  function allowInvite(run: () => void) {
    if (!profile.signedIn) {
      setMode("sign");
      return;
    }
    // The slot is already taken. Offering "add a caregiver" here only leads
    // to the server refusing the second person.
    if (profile.helpers.length > 0) {
      setMode("full");
      return;
    }
    const gate = inviteGate(entitlement);
    if (gate === "sign" || gate === "premium") {
      setMode(gate);
      return;
    }
    if (gate === "trial") {
      pending.current = run;
      setMode("trial");
      return;
    }
    run();
  }

  function confirmTrial() {
    const run = pending.current;
    pending.current = null;
    setMode(null);
    run?.();
  }

  return { mode, close, allowPremium, allowInvite, confirmTrial, entitlement, profile, next };
}

export function FeatureSheets({
  mode,
  next,
  onClose,
  onTrialConfirm,
}: {
  mode: GateMode | null;
  next: string;
  onClose: () => void;
  onTrialConfirm: () => void;
}) {
  const t = useTranslations("care");
  if (mode === "sign") {
    return (
      <Sheet title={t("premium.signTitle")} onClose={onClose}>
        <p className="text-ink-2">{t("premium.signBody")}</p>
        <GoogleSignInForm className="mt-4">
          <input type="hidden" name="next" value={next} />
          <button type="submit" className="btn btn-primary w-full">
            <GoogleMark />
            {t("premium.signIn")}
          </button>
        </GoogleSignInForm>
      </Sheet>
    );
  }
  if (mode === "premium") {
    return (
      <Sheet title={t("premium.lockTitle")} onClose={onClose}>
        <p className="text-ink-2">{t("premium.lockBody")}</p>
        <Link href="/get-premium" className="btn btn-primary mt-4 w-full">
          {t("premium.getPremium")}
        </Link>
        <button type="button" className="btn btn-secondary mt-2 w-full" onClick={onClose}>
          {t("premium.notNow")}
        </button>
      </Sheet>
    );
  }
  if (mode === "trial") {
    return (
      <Sheet title={t("premium.trialTitle")} onClose={onClose}>
        <p className="text-ink-2">{t("premium.trialBody")}</p>
        <button type="button" className="btn btn-primary mt-4 w-full" onClick={onTrialConfirm}>
          {t("premium.trialConfirm")}
        </button>
        <Link href="/get-premium" className="btn btn-secondary mt-2 w-full">
          {t("premium.trialBuy")}
        </Link>
      </Sheet>
    );
  }
  if (mode === "full") {
    return (
      <Sheet title={t("premium.slotTitle")} onClose={onClose}>
        <p className="text-ink-2">{t("premium.slotBody")}</p>
      </Sheet>
    );
  }
  return null;
}

/** Today chip. Free and Trial open checkout; Premium opens the plan page. */
export function PlanChip() {
  const t = useTranslations("care");
  const locale = useLocale() as Locale;
  const { entitlement, profile } = useCare();
  if (!profile.signedIn || !entitlement.confirmed) return null;

  const end =
    entitlement.state === "premium"
      ? entitlement.premiumEndsAt
      : entitlement.state === "trial"
        ? entitlement.trialEndsAt
        : null;
  const label =
    entitlement.state === "premium"
      ? t("premium.chipPremium")
      : entitlement.state === "trial"
        ? t("premium.chipTrial", { days: formatNumber(daysRemaining(end), locale) })
        : t("premium.chipFree");
  const href = entitlement.state === "premium" ? "/account" : "/get-premium";

  return (
    <Link
      href={href}
      data-testid="plan-chip"
      data-plan={entitlement.state}
      className="mt-3 inline-flex min-h-9 items-center rounded-full border border-line bg-surface px-3 text-small font-medium text-ink"
    >
      {label}
      {end && entitlement.state !== "free" ? (
        <span className="ml-2 font-normal text-ink-2">{t("premium.until", { date: formatDate(end, locale) })}</span>
      ) : null}
    </Link>
  );
}
