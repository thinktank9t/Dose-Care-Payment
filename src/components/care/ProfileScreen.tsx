"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { signOut } from "@/lib/actions/auth";
import { GoogleMark } from "@/components/GoogleMark";
import { GoogleSignInForm } from "@/components/GoogleSignInForm";
import { PlayStoreLink } from "@/components/PlayStoreLink";
import { PwaInstallCard } from "./PwaInstallCard";
import { QrCode } from "@/components/QrCode";
import { Sparkle } from "@/components/Sparkle";
import { playStore } from "@/lib/env";
import { THEME_EVENT, applyContrast, applyTextScale, switchTheme } from "@/lib/appearance";
import { locales, type Locale } from "@/i18n/routing";
import { rememberLocaleChoice } from "@/i18n/locale-choice";
import { daysRemaining } from "@/lib/entitlement";
import { formatDate, formatNumber } from "@/lib/format";
import { TEXT_SCALES, THEME_CHOICES, type TextScale, type ThemeChoice } from "@/lib/theme";
import { Icon, Segmented, Sheet, Toggle } from "./chrome";
import { FeatureSheets, useFeatureGate } from "./PremiumGate";
import { useCare } from "./store";

export function ProfileScreen({
  theme,
  contrast,
  scale,
}: {
  theme: ThemeChoice;
  contrast: boolean;
  scale: TextScale;
}) {
  const t = useTranslations("care");
  const tApp = useTranslations("app");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const store = playStore();
  const { profile, session, setName, entitlement } = useCare();
  const gate = useFeatureGate("/profile");
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState(profile.name);
  const [language, setLanguage] = useState(false);
  const [mode, setMode] = useState(theme);
  const [high, setHigh] = useState(contrast);
  const [size, setSize] = useState(scale);
  const initial = (profile.name.trim()[0] || "D").toUpperCase();

  // This page can come from the router's prefetch cache, rendered before the
  // last appearance change. The <html> element always has the live values.
  useEffect(() => {
    const root = document.documentElement;
    const theme = root.dataset.theme;
    setMode(theme === "light" || theme === "dark" ? theme : "system");
    setHigh(root.dataset.contrast === "high");
    const percent = Math.round(parseFloat(root.style.fontSize) || 100);
    setSize(percent === 115 ? "1.15" : percent === 130 ? "1.3" : "1");
    // The header toggle can change the theme while this page is open.
    const onTheme = (event: Event) => setMode((event as CustomEvent<ThemeChoice>).detail);
    window.addEventListener(THEME_EVENT, onTheme);
    return () => window.removeEventListener(THEME_EVENT, onTheme);
  }, []);

  return (
    <div className="container-page py-8 lg:py-10">
      <h1>{t("profile.title")}</h1>
      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-2">
      <div>
      <section className="card flex items-center gap-3 p-5">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft font-heading text-[24px] text-accent-ink">{initial}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[18px] font-medium [overflow-wrap:anywhere]">{profile.name.trim() || t("today.friend")}</span>
          <span className="block text-small text-ink-2 [overflow-wrap:anywhere]">{profile.signedIn ? session?.email || t("profile.personal") : t("profile.guest")}</span>
        </span>
        <button type="button" className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-accent-soft px-5 font-medium text-accent-ink" onClick={() => { setDraft(profile.name); setEdit(true); }}>{t("profile.edit")}</button>
      </section>

      {profile.signedIn && entitlement.confirmed ? <PlanSummary /> : null}

      <p className="label-micro mt-6">{t("profile.careTeam")}</p>
      <Link href="/care" className="card mt-2 flex min-h-14 items-center px-4 font-medium text-accent-ink">{t("profile.addCaregiver")}</Link>

      <p className="label-micro mt-6">{t("profile.prescriptions")}</p>
      <button type="button" className="card mt-2 flex min-h-14 w-full items-center justify-between px-4 text-left" onClick={() => { if (gate.allowPremium()) router.push("/prescriptions"); }}>
        <span className="inline-flex items-center gap-3"><Icon name="star" size={18} />{t("profile.myPrescriptions")}</span>
        <Icon name="chevron" size={18} />
      </button>

      </div>
      <div>
      <p className="label-micro">{t("profile.accessibility")}</p>
      <section className="card mt-2 divide-y divide-line px-4 py-1">
        <button type="button" className="flex min-h-14 w-full items-center justify-between gap-3 py-3 text-left" onClick={() => setLanguage(true)}>
          <span className="inline-flex items-center gap-3"><Icon name="users" size={18} />{t("profile.language")}</span>
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-ink-2">{locale === "bn" ? t("setup.bangla") : t("setup.english")} <Icon name="chevron" size={16} /></span>
        </button>
        <div className="min-h-14 py-3">
          <p className="mb-2 inline-flex items-center gap-3"><Icon name="contrast" size={18} />{t("profile.textSize")}</p>
          <Segmented<TextScale>
            label={t("profile.textSize")}
            value={size}
            onChange={(next) => { setSize(next); applyTextScale(next); }}
            options={TEXT_SCALES.map((item) => ({ value: item, label: t(item === "1" ? "profile.normal" : item === "1.15" ? "profile.large" : "profile.extra") }))}
          />
        </div>
        <div className="min-h-14 py-3">
          <p className="mb-2 inline-flex items-center gap-3"><Icon name="sun" size={18} />{t("profile.appearance")}</p>
          <Segmented<ThemeChoice>
            label={t("profile.appearance")}
            value={mode}
            onChange={(next) => { setMode(next); switchTheme(next); }}
            options={THEME_CHOICES.map((item) => ({ value: item, label: t(`profile.theme.${item}`) }))}
          />
        </div>
        <div className="flex min-h-14 items-center justify-between gap-3 py-3">
          <span>
            <span className="block">{t("profile.contrast")}</span>
            <span className="text-small text-ink-2">{t("profile.contrastHint")}</span>
          </span>
          <Toggle on={high} label={t("profile.contrast")} onChange={(next) => { setHigh(next); applyContrast(next); }} />
        </div>
      </section>

      <p className="label-micro mt-6">{t("profile.account")}</p>
      {profile.signedIn ? (
        <>
          <Link href="/account" className="card mt-2 flex min-h-14 items-center justify-between px-4" data-testid="profile-plan">
            <span className="inline-flex items-center gap-3"><Sparkle size={18} className="text-accent" />{t("profile.plan")}</span>
            <Icon name="chevron" size={18} />
          </Link>
          <form action={signOut} className="card mt-2 p-4">
            <p className="text-small text-ink-2">{t("profile.signedIn")}</p>
            <button type="submit" className="btn btn-secondary mt-3 w-full" data-testid="sign-out">{t("profile.signOut")}</button>
          </form>
        </>
      ) : (
        <GoogleSignInForm className="card mt-2 p-4">
          <input type="hidden" name="next" value="/profile" />
          <button type="submit" className="flex min-h-14 w-full items-center gap-3 text-left">
            <GoogleMark />
            <span>
              <span className="block font-medium">{t("profile.signIn")}</span>
              <span className="text-small text-ink-2">{t("profile.signInHint")}</span>
            </span>
          </button>
        </GoogleSignInForm>
      )}
      </div>
      </div>

      <section className="card mt-6 px-4 py-4" data-testid="profile-app" aria-labelledby="profile-app-h">
        <p className="label-micro">{t("profile.appLabel")}</p>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 id="profile-app-h" className="font-heading text-[16px] leading-snug tracking-normal">{t("profile.appTitle")}</h2>
            <p className="mt-1 max-w-[46ch] text-small text-ink-2">
              {store.isPlaceholder ? tApp("comingSoonNote") : t("profile.appBody")}
            </p>
            <div className="mt-3">
              <PlayStoreLink pendingLabel={tApp("playStore")} compact testId="profile-play-store-link" />
            </div>
          </div>
          {store.isPlaceholder ? null : (
            <div className="hidden shrink-0 md:block">
              <div className="w-fit rounded-xl border border-line bg-surface p-2">
                <QrCode value={store.url} size={96} title={tApp("qrAlt")} />
              </div>
              <p className="mt-2 text-center text-[12px] text-ink-2">{tApp("scan")}</p>
            </div>
          )}
        </div>
      </section>

      <PwaInstallCard />

      {edit ? (
        <Sheet title={t("profile.edit")} onClose={() => setEdit(false)}>
          <label className="text-small text-ink-2" htmlFor="edit-name">{t("setup.nameLabel")}</label>
          <input id="edit-name" className="field mt-2 w-full" value={draft} onChange={(event) => setDraft(event.target.value)} />
          <button type="button" className="btn btn-primary mt-4 w-full" disabled={!draft.trim()} onClick={() => { setName(draft.trim()); setEdit(false); }}>{t("profile.save")}</button>
        </Sheet>
      ) : null}
      {language ? (
        <Sheet title={t("profile.language")} onClose={() => setLanguage(false)}>
          <ul className="space-y-2">
            {locales.map((item) => (
              <li key={item}>
                <Link
                  href="/profile"
                  locale={item}
                  replace
                  data-testid={`lang-${item}`}
                  onClick={() => rememberLocaleChoice(item)}
                  className={`flex min-h-14 items-center rounded-[18px] border px-4 ${item === locale ? "border-accent bg-accent-soft text-accent-ink" : "border-line"}`}
                >
                  {item === "bn" ? t("setup.bangla") : t("setup.english")}
                </Link>
              </li>
            ))}
          </ul>
        </Sheet>
      ) : null}
      <FeatureSheets
        mode={gate.mode}
        next={gate.next}
        onClose={gate.close}
        onTrialConfirm={gate.confirmTrial}
      />
    </div>
  );
}

function PlanSummary() {
  const t = useTranslations("care");
  const locale = useLocale() as Locale;
  const { entitlement } = useCare();
  const end =
    entitlement.state === "premium"
      ? entitlement.premiumEndsAt
      : entitlement.state === "trial"
        ? entitlement.trialEndsAt
        : null;
  const title =
    entitlement.state === "premium"
      ? t("premium.chipPremium")
      : entitlement.state === "trial"
        ? t("premium.chipTrial", { days: formatNumber(daysRemaining(end), locale) })
        : t("premium.chipFree");
  const href = entitlement.state === "premium" ? "/account" : "/get-premium";

  return (
    <>
      <p className="label-micro mt-6">{t("premium.yourPlan")}</p>
      <Link href={href} className="card mt-2 flex min-h-14 items-center justify-between gap-3 px-4" data-testid="profile-plan-state">
        <span className="min-w-0">
          <span className="block font-medium">{title}</span>
          {end ? <span className="block text-small text-ink-2">{t("premium.until", { date: formatDate(end, locale) })}</span> : null}
        </span>
        <span className="shrink-0 text-small font-medium text-accent-ink">
          {entitlement.state === "premium" ? t("profile.plan") : t("premium.getPremium")}
        </span>
      </Link>
    </>
  );
}
