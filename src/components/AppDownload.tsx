import { getTranslations } from "next-intl/server";
import { playStore } from "@/lib/env";
import { ComingSoonBanner } from "./ComingSoonBanner";
import { PlayStoreLink } from "./PlayStoreLink";
import { QrCode } from "./QrCode";
import { SectionLabel } from "./SectionLabel";

/**
 * "Download the app" band on the landing page.
 *
 * When the real listing URL is set, the QR code and the official Play badge
 * both point at it. Until then there is no QR, the button is inert, and one
 * "coming soon" pill plus one sentence say so, rather than a dead link.
 */
export async function AppDownload() {
  const t = await getTranslations("app");
  const { url, isPlaceholder } = playStore();

  return (
    <section className="py-10" aria-labelledby="app-h">
      <div className="card flex flex-col gap-8 p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
        <div className="max-w-[46ch]">
          <SectionLabel className="mb-3">{t("label")}</SectionLabel>
          <h2 id="app-h">{t("title")}</h2>
          {/* The body talks about scanning the code, so it only shows with one. */}
          {isPlaceholder ? (
            <div className="mt-4">
              <ComingSoonBanner kind="app" plain />
            </div>
          ) : (
            <p className="mt-4 text-ink-2">{t("body")}</p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <PlayStoreLink pendingLabel={t("playStore")} />
          </div>
          <p className="mt-3 max-w-[46ch] text-small text-ink-2" data-testid="iphone-home-note">
            {t("iphoneHome")}
          </p>
        </div>

        {/* QR card, only for a real listing: a code that scans to a
            placeholder would look like it works. The quiet zone is part of
            the SVG, hence the tight padding. */}
        {isPlaceholder ? null : (
          <div className="shrink-0 self-start md:self-center">
            <div className="w-fit rounded-2xl border border-line bg-surface p-3">
              <QrCode value={url} size={148} title={t("qrAlt")} />
            </div>
            <p className="mt-3 text-center text-small text-ink-2">{t("scan")}</p>
          </div>
        )}
      </div>
    </section>
  );
}
