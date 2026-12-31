import { getTranslations } from "next-intl/server";
import { playStore } from "@/lib/env";
import { ComingSoonBanner } from "./ComingSoonBanner";
import { IphoneHomePath } from "./IphoneHomePath";
import { PlayStoreLink } from "./PlayStoreLink";
import { QrCode } from "./QrCode";
import { SectionLabel } from "./SectionLabel";

/**
 * Phone paths on the landing page. Android keeps the Play badge and QR
 * together. iPhone sits below that group, so the Play QR is not read as an
 * iPhone download.
 */
export async function AppDownload() {
  const t = await getTranslations("app");
  const { url, isPlaceholder } = playStore();

  return (
    <section className="py-10" aria-labelledby="app-h">
      <div className="card p-6 sm:p-8">
        <SectionLabel className="mb-3">{t("label")}</SectionLabel>
        <h2 id="app-h">{t("title")}</h2>

        <div className="mt-6 flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-[46ch]">
            <p className="label-micro">{t("androidLabel")}</p>
            {isPlaceholder ? (
              <div className="mt-4">
                <ComingSoonBanner kind="app" plain />
              </div>
            ) : (
              <p className="mt-3 text-ink-2">{t("body")}</p>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <PlayStoreLink pendingLabel={t("playStore")} />
            </div>
          </div>

          {isPlaceholder ? null : (
            <div className="shrink-0 self-start md:self-center">
              <div className="w-fit rounded-2xl border border-line bg-surface p-3">
                <QrCode value={url} size={148} title={t("qrAlt")} />
              </div>
              <p className="mt-3 text-center text-small text-ink-2">{t("scan")}</p>
            </div>
          )}
        </div>

        <IphoneHomePath />
      </div>
    </section>
  );
}
