"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

function isStandalone() {
  const media = window.matchMedia("(display-mode: standalone)").matches;
  const iosStandalone = "standalone" in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return media || iosStandalone;
}

function isIos() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function ShareGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M12 3.5v11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="m8.2 7.2 3.8-3.7 3.8 3.7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6 11.5v7.2A1.8 1.8 0 0 0 7.8 20.5h8.4A1.8 1.8 0 0 0 18 18.7v-7.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function HomeAddGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="4" y="4" width="16" height="16" rx="3.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 8.2v7.6M8.2 12h7.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Profile note that iPhone users can add the website to the Home Screen.
 * Safari steps show only on iPhone and iPad. Android keeps the Play Store
 * card above. Hidden once the site is already running from the home screen.
 */
export function PwaInstallCard() {
  const t = useTranslations("care");
  const tApp = useTranslations("app");
  const [ready, setReady] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    setStandalone(isStandalone());
    setIos(isIos());
    setReady(true);
  }, []);

  if (!ready || standalone) return null;

  const steps = [
    { icon: <ShareGlyph />, text: t("profile.pwaStepShare") },
    { icon: <HomeAddGlyph />, text: t("profile.pwaStepHome") },
    { icon: null, text: t("profile.pwaStepAdd") },
  ];

  return (
    <section className="card mt-6 px-4 py-4" data-testid="pwa-install" aria-labelledby="pwa-install-h">
      <p className="label-micro">{t("profile.pwaLabel")}</p>
      <h2 id="pwa-install-h" className="mt-2 font-heading text-[16px] leading-snug tracking-normal">
        {t("profile.pwaTitle")}
      </h2>
      <p className="mt-1 max-w-[46ch] text-small text-ink-2" data-testid="iphone-home-note">
        {ios ? t("profile.pwaLead") : tApp("iphoneHome")}
      </p>
      {ios ? (
        <ol className="mt-3 space-y-2">
          {steps.map((step, index) => (
            <li key={step.text} className="flex items-start gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[13px] font-medium text-accent-ink">
                {index + 1}
              </span>
              <span className="flex min-h-7 items-center gap-2 text-small text-ink">
                {step.icon ? <span className="text-accent-ink">{step.icon}</span> : null}
                {step.text}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}
