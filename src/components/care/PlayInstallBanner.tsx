"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { PlayStoreLink } from "@/components/PlayStoreLink";
import { playStore } from "@/lib/env";
import { Icon } from "./chrome";

const DISMISS_KEY = "dosecare.playBanner.dismissed";

/**
 * Install bar under the signed-in header. Shown on every width after setup.
 * Closing it hides it for this browser session only, so the next visit shows
 * it again. An older localStorage dismiss is ignored and cleared.
 */
export function PlayInstallBanner({ visible }: { visible: boolean }) {
  const t = useTranslations("care");
  const tApp = useTranslations("app");
  const { isPlaceholder } = playStore();
  const [ready, setReady] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    window.localStorage.removeItem(DISMISS_KEY);
    setDismissed(window.sessionStorage.getItem(DISMISS_KEY) === "1");
    setReady(true);
  }, []);

  if (!visible || !ready || dismissed) return null;

  return (
    <aside
      className="border-b border-line bg-surface"
      data-testid="play-install-banner"
      aria-label={t("banner.title")}
    >
      <div className="container-page flex items-center gap-2 py-1.5">
        <p className="min-w-0 flex-1 text-[13px] font-medium leading-snug text-ink">
          {isPlaceholder ? tApp("comingSoon") : t("banner.title")}
        </p>
        <PlayStoreLink pendingLabel={tApp("playStore")} compact testId="play-banner-link" />
        <button
          type="button"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-2 hover:text-ink"
          aria-label={t("banner.dismiss")}
          data-testid="play-install-dismiss"
          onClick={() => {
            window.sessionStorage.setItem(DISMISS_KEY, "1");
            setDismissed(true);
          }}
        >
          <Icon name="close" size={18} />
        </button>
      </div>
    </aside>
  );
}
