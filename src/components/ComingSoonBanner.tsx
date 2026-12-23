import { getTranslations } from "next-intl/server";

/**
 * Coming-soon notice for the public site and Get Premium. One card, one
 * pill, one sentence — the same pattern as the Play download.
 */
export async function ComingSoonBanner({
  kind = "site",
  plain = false,
}: {
  kind?: "site" | "premium" | "app";
  /** Drop the card chrome when the banner already sits inside a card. */
  plain?: boolean;
}) {
  const t = await getTranslations("comingSoon");
  const title = kind === "premium" ? t("premiumTitle") : kind === "app" ? t("appTitle") : t("bannerTitle");
  const body = kind === "premium" ? t("premiumBody") : kind === "app" ? t("appBody") : t("bannerBody");

  return (
    <aside
      className={
        plain
          ? "flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4"
          : "card flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:gap-4"
      }
      role="status"
      data-testid={`coming-soon-${kind}`}
    >
      <span className="pill w-fit shrink-0 bg-accent-soft text-accent-ink">{t("pill")}</span>
      <div className="min-w-0">
        <p className="font-heading text-[18px] text-ink">{title}</p>
        <p className="mt-2 text-small text-ink-2">{body}</p>
      </div>
    </aside>
  );
}
