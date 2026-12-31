"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { PlayStoreLink } from "@/components/PlayStoreLink";
import { playStore } from "@/lib/env";
import { Icon } from "./chrome";

const DISMISS_KEY = "dosecare.playBanner.dismissed";

/**
 * Slim phone-only install bar. Hidden on wide screens, during onboarding, and
 * after the person closes it. The choice is stored in localStorage so it does
 * not come back on the next visit.
 */
export function PlayInstallBanner({ visible }: { visible: boolean }) {
  const t = useTranslations("care");
  const tApp = useTranslations("app");
  const { isPlaceholder } = playStore();
  const [ready, setReady] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    setDismissed(window.localStorage.getItem(DISMISS_KEY) === "1");
    setReady(true);
  }, []);

  if (!visible || !ready || dismissed) return null;

  return (
    <aside
      className="border-b border-line bg-surface md:hidden"
      data-testid="play-install-banner"
      aria-label={t("banner.title")}
    >
      <div className="container-page flex flex-wrap items-center gap-3 py-2.5">
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-medium text-ink">{isPlaceholder ? tApp("comingSoon") : t("banner.title")}</p>
          <p className="mt-0.5 text-[12px] leading-snug text-ink-2">
            {isPlaceholder ? tApp("comingSoonNote") : t("banner.body")}
          </p>
        </div>
        <PlayStoreLink pendingLabel={tApp("playStore")} compact testId="play-banner-link" />
        <button
          type="button"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-2 hover:text-ink"
          aria-label={t("banner.dismiss")}
          data-testid="play-install-dismiss"
          onClick={() => {
            window.localStorage.setItem(DISMISS_KEY, "1");
            setDismissed(true);
          }}
        >
          <Icon name="close" size={18} />
        </button>
      </div>
    </aside>
  );
}
