import { getTranslations } from "next-intl/server";
import { playStore } from "@/lib/env";
import { ComingSoonBanner } from "./ComingSoonBanner";
import { QrCode } from "./QrCode";
import { SectionLabel } from "./SectionLabel";

/** A plain play triangle, in one colour — not Google's badge artwork. */
function PlayGlyph({ size = 17 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M6 3.2v17.6a1.2 1.2 0 0 0 1.82 1.03l14.6-8.8a1.2 1.2 0 0 0 0-2.06L7.82 2.17A1.2 1.2 0 0 0 6 3.2z" />
    </svg>
  );
}

/**
 * Official "Get it on Google Play" badge. English artwork on every locale.
 * The PNG already includes Google's clear space, so the image is shown as-is.
 * Height 60px keeps the badge itself above the 28px minimum.
 */
function PlayBadge() {
  return (
    // Official store artwork; next/image would recompress it.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/google-play-badge-en.png"
      alt="Get it on Google Play"
      width={646}
      height={250}
      className="h-[60px] w-auto"
    />
  );
}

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
            {isPlaceholder ? (
              <span
                className="btn btn-secondary cursor-not-allowed opacity-60"
                aria-disabled="true"
                data-testid="play-store-pending"
              >
                <PlayGlyph />
                {t("playStore")}
              </span>
            ) : (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                data-testid="play-store-link"
              >
                <PlayBadge />
              </a>
            )}
          </div>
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
