import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getSession } from "@/lib/auth/session";
import { Sparkle } from "./Sparkle";

/**
 * "Already paid?" entry point to /check-status.
 *
 * Shown under the pricing cards and on the Get Premium page — the two places a
 * returning customer lands when they are really asking "do I already have
 * this?". Deliberately quieter than the buy CTAs around it: it must never
 * compete with them for a first-time visitor's attention.
 */
export async function CheckStatusCard({ actionOnly = false }: { actionOnly?: boolean } = {}) {
  const t = await getTranslations("checkStatus");
  let signedIn = false;
  try {
    signedIn = Boolean(await getSession());
  } catch {
    signedIn = false;
  }
  const href = signedIn ? "/account" : "/check-status";
  const cta = signedIn ? t("billingCta") : t("bannerCta");

  // The landing hero already says "Already paid? Check your Premium status",
  // so under the prices this is just the action, not the sentence again.
  // A signed-in person already has an account, so this opens billing.
  if (actionOnly) {
    return (
      <Link
        href={href}
        className="btn btn-secondary w-full whitespace-nowrap sm:w-auto"
        data-testid="link-check-status"
      >
        <Sparkle size={15} className="text-accent" />
        {cta}
      </Link>
    );
  }

  return (
    <section
      className="card flex flex-col gap-4 bg-accent-soft/40 p-6 sm:flex-row sm:items-center sm:justify-between"
      data-testid="check-status-card"
    >
      <div className="min-w-0">
        <h3 className="flex items-center gap-2 text-[18px]">
          <Sparkle size={15} className="text-accent" />
          {signedIn ? t("billingTitle") : t("bannerTitle")}
        </h3>
        <p className="mt-2 text-small text-ink-2">{signedIn ? t("billingBody") : t("bannerBody")}</p>
      </div>
      <Link
        href={href}
        className="btn btn-secondary shrink-0 whitespace-nowrap"
        data-testid="link-check-status"
      >
        {cta}
      </Link>
    </section>
  );
}
