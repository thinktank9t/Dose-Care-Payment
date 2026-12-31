"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone() {
  const media = window.matchMedia("(display-mode: standalone)").matches;
  const iosStandalone = "standalone" in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return media || iosStandalone;
}

function isIos() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/**
 * Profile card for adding the website to the home screen. Hidden once the
 * site is already running as an installed app. Chrome gets a real Install
 * button when the browser offers one; iPhone gets Share instructions.
 */
export function PwaInstallCard() {
  const t = useTranslations("care");
  const [ready, setReady] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    setInstalled(isStandalone());
    setIos(isIos());
    setReady(true);

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!ready || installed) return null;

  return (
    <section className="card mt-6 px-4 py-4" data-testid="pwa-install" aria-labelledby="pwa-install-h">
      <p className="label-micro">{t("profile.pwaLabel")}</p>
      <h2 id="pwa-install-h" className="mt-2 font-heading text-[16px] leading-snug tracking-normal">
        {t("profile.pwaTitle")}
      </h2>
      <p className="mt-1 max-w-[46ch] text-small text-ink-2">
        {promptEvent ? t("profile.pwaBody") : ios ? t("profile.pwaIos") : t("profile.pwaMenu")}
      </p>
      {promptEvent ? (
        <button
          type="button"
          className="btn btn-primary mt-3"
          data-testid="pwa-install-button"
          onClick={() => {
            const event = promptEvent;
            setPromptEvent(null);
            void event.prompt();
          }}
        >
          {t("profile.pwaInstall")}
        </button>
      ) : null}
    </section>
  );
}
