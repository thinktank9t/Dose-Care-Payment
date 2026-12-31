"use client";

import { useTranslations } from "next-intl";
import { PlayStoreLink } from "@/components/PlayStoreLink";
import { playStore } from "@/lib/env";

/**
 * Phone-only Play strip under the signed-in header. Always visible: there is
 * no close control. Wide screens keep the badge in the top bar instead.
 */
export function PlayInstallBanner() {
  const t = useTranslations("care");
  const tApp = useTranslations("app");
  const { isPlaceholder } = playStore();

  return (
    <aside
      className="border-t border-line bg-surface md:hidden"
      data-testid="play-install-banner"
      aria-label={t("banner.title")}
    >
      <div className="container-page flex items-center gap-2 py-1.5">
        <p className="min-w-0 flex-1 text-[13px] font-medium leading-snug text-ink">
          {isPlaceholder ? tApp("comingSoon") : t("banner.title")}
        </p>
        <PlayStoreLink pendingLabel={tApp("playStore")} compact testId="play-banner-link" />
      </div>
    </aside>
  );
}
