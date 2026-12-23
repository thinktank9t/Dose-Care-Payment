import { unstable_cache } from "next/cache";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { premiumComingSoon } from "@/lib/env";
import { formatBdt } from "@/lib/format";
import {
  bestValuePeriod,
  byDuration,
  fetchActivePlans,
  parseDuration,
  savingAgainstShortest,
  type ClaimPlan,
} from "@/lib/premium-claim";
import { Skeleton } from "./Skeleton";
import { Sparkle } from "./Sparkle";

/**
 * Shown while the plans query is in flight. Same grid and card height as the
 * real thing, so the prices drop in without shifting the page.
 */
export function PriceCardsSkeleton() {
  return (
    <div className="shimmer grid gap-4 sm:grid-cols-2" role="status" aria-busy="true">
      {[0, 1].map((i) => (
        <Skeleton key={i} className="h-[232px]" />
      ))}
    </div>
  );
}

/**
 * Plans change rarely, and the landing page renders on every visit (it reads
 * cookies), so keep the lookup for 5 minutes instead of querying Supabase each
 * time. A failed lookup throws and is not cached.
 */
const cachedPlans = unstable_cache(fetchActivePlans, ["active-plans"], { revalidate: 300 });

/** Periods that already have translated copy in the `plans` namespace. */
const NAMED_PERIODS = new Set(["monthly", "yearly"]);

export async function PriceCards() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("plans");
  const tg = await getTranslations("getPremium");
  const soon = await getTranslations("comingSoon");
  const comingSoon = premiumComingSoon();

  let plans: ClaimPlan[] = [];
  let failed = false;
  try {
    plans = await cachedPlans();
  } catch {
    // Never let a pricing lookup take the landing page down.
    failed = true;
  }

  if (failed || plans.length === 0) {
    return (
      <p className="card p-6 text-small text-ink-2" role="status">
        {failed ? tg("plansError") : tg("plansEmpty")}
      </p>
    );
  }

  const planName = (p: string) =>
    NAMED_PERIODS.has(p) ? t(p) : p.charAt(0).toUpperCase() + p.slice(1);

  const perLabel = (p: string) =>
    p === "monthly" ? t("perMonth") : p === "yearly" ? t("perYear") : null;

  const billedLabel = (plan: ClaimPlan) => {
    if (plan.period === "monthly") return t("billedMonthly");
    if (plan.period === "yearly") return t("billedOnce");
    const parsed = parseDuration(plan.duration);
    return parsed ? tg(`duration_${parsed.unit}`, { count: parsed.count }) : plan.duration;
  };

  const ctaLabel = (p: string) =>
    p === "monthly" ? t("subscribeMonthly") : p === "yearly" ? t("subscribeYearly") : tg("submit");

  const ordered = [...plans].sort(byDuration);
  const highlighted = bestValuePeriod(ordered);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {ordered.map((plan) => {
        const highlight = plan.period === highlighted;
        const per = perLabel(plan.period);
        const saving = savingAgainstShortest(plan, ordered);
        return (
          <article
            key={plan.period}
            className="card flex flex-col gap-5 p-6"
            // The suggested plan gets one 2px accent line in place of the
            // hairline, never a border plus a ring.
            style={highlight ? { border: "2px solid var(--accent)" } : undefined}
            data-testid={`price-${plan.period}`}
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="flex items-center gap-2">
                <Sparkle size={16} className="text-accent" />
                {planName(plan.period)}
              </h3>
              {highlight ? <span className="pill bg-accent-soft text-accent-ink">{t("bestValue")}</span> : null}
            </div>

            <div>
              <p className="flex items-baseline gap-2">
                <span className="font-heading text-[38px] leading-none text-ink">
                  {formatBdt(plan.amount, locale)}
                </span>
                {per ? <span className="text-small text-ink-2">{per}</span> : null}
              </p>
              {saving > 0 ? (
                <p className="mt-3 inline-flex rounded-full bg-accent-soft px-3 py-1 text-[12px] font-semibold text-accent-ink">
                  {t("savePerYear", { amount: formatBdt(saving, locale) })}
                </p>
              ) : null}
            </div>

            <p className="text-small text-ink-2">{billedLabel(plan)}</p>

            {comingSoon ? (
              <span
                className="btn btn-secondary mt-auto cursor-not-allowed opacity-60"
                aria-disabled="true"
                data-testid={`price-${plan.period}-soon`}
              >
                {soon("cta")}
              </span>
            ) : (
              <Link
                href={`/get-premium?plan=${encodeURIComponent(plan.period)}`}
                className={`btn ${highlight ? "btn-primary" : "btn-secondary"} mt-auto`}
              >
                {ctaLabel(plan.period)}
              </Link>
            )}
          </article>
        );
      })}
    </div>
  );
}
