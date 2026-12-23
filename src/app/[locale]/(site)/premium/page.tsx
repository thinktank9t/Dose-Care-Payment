import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getSession } from "@/lib/auth/session";
import { AppDownload } from "@/components/AppDownload";
import { CareAnimation } from "@/components/CareAnimation";
import { CheckStatusCard } from "@/components/CheckStatusCard";
import { ComingSoonBanner } from "@/components/ComingSoonBanner";
import { ComparisonTable } from "@/components/ComparisonTable";
import { PriceCards, PriceCardsSkeleton } from "@/components/PriceCards";
import { SectionLabel } from "@/components/SectionLabel";
import { Sparkle } from "@/components/Sparkle";
import { premiumComingSoon } from "@/lib/env";

/** Prices are read from `plans`, so re-render every 5 minutes. */
export const revalidate = 300;

/**
 * The public front door. `/` is the signed-in app, so the middleware sends
 * signed-out visitors here; the header's "Sign in" leads on into the app.
 */
export default async function LandingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("landing");
  const soon = await getTranslations("comingSoon");
  const comingSoon = premiumComingSoon();
  let signedIn = false;
  try {
    signedIn = Boolean(await getSession());
  } catch {
    signedIn = false;
  }

  const steps = [1, 2, 3] as const;
  const faqs = [1, 2, 3] as const;

  return (
    <div className="container-page">
      {/* Hero. The care circle sits beside the headline on a wide screen and
          under it on a phone, where the words have to come first. */}
      <section className="grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-14">
        <div>
          <SectionLabel className="mb-4 flex items-center gap-2">
            <Sparkle size={12} className="text-accent" />
            {t("label")}
          </SectionLabel>
          <h1 className="max-w-[16ch]">{t("title")}</h1>
          <p className="mt-5 max-w-[56ch] text-body-lg text-ink-2">{t("subtitle")}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link href="/get-premium" className="btn btn-primary" data-testid="cta-get-premium">
              <Sparkle size={16} />
              {t("cta")}
            </Link>
            <Link href="/premium#compare" className="btn btn-secondary">
              {t("secondaryCta")}
            </Link>
          </div>
          <p className="mt-4 text-small text-ink-2">
            {comingSoon ? soon("payNote") : t("payWithBkash")}
          </p>
          <p className="mt-2 text-small text-ink-2">
            {t("alreadyPaid")}{" "}
            <Link
              href={signedIn ? "/account" : "/check-status"}
              className="font-medium text-accent-ink underline"
              data-testid="hero-check-status"
            >
              {signedIn ? t("ctaAccount") : t("checkStatusCta")}
            </Link>
          </p>
        </div>

        <CareAnimation className="mx-auto w-[220px] shrink-0 sm:w-[264px] lg:mx-0 lg:w-[320px]" />
      </section>

      {/* How it works */}
      <section className="py-10" aria-labelledby="how">
        <SectionLabel className="mb-3">{t("howLabel")}</SectionLabel>
        <h2 id="how">{t("howTitle")}</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {steps.map((n) => (
            <li key={n} className="card p-5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-soft font-heading text-[15px] text-accent-ink">
                {n}
              </span>
              <h3 className="mt-4 text-[18px]">{t(`step${n}Title`)}</h3>
              <p className="mt-2 text-small text-ink-2">{t(`step${n}Body`)}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Comparison */}
      <section id="compare" className="scroll-mt-20 py-10" aria-labelledby="compare-h">
        <SectionLabel className="mb-3">{t("compareLabel")}</SectionLabel>
        <h2 id="compare-h">{t("compareTitle")}</h2>
        <div className="mt-6">
          <ComparisonTable />
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="scroll-mt-20 py-10" aria-labelledby="pricing-h">
        <SectionLabel className="mb-3">{t("pricingLabel")}</SectionLabel>
        <h2 id="pricing-h">{t("pricingTitle")}</h2>
        {comingSoon ? (
          <div className="mt-6">
            <ComingSoonBanner kind="premium" />
          </div>
        ) : null}
        {/* The plans come from the database; stream them in so the rest of
            the page paints straight away instead of waiting on the query. */}
        <div className="mt-6">
          <Suspense fallback={<PriceCardsSkeleton />}>
            <PriceCards />
          </Suspense>
        </div>
        <p className="mt-4 text-small text-ink-2">
          {comingSoon ? soon("pricingNote") : t("pricingNote")}
        </p>
        <div className="mt-6">
          <CheckStatusCard actionOnly />
        </div>
      </section>

      {/* Get the app */}
      <AppDownload />

      {/* FAQ */}
      <section className="py-10" aria-labelledby="faq">
        <SectionLabel className="mb-3">{t("faqLabel")}</SectionLabel>
        <h2 id="faq">{t("faqTitle")}</h2>
        <dl className="mt-6 grid gap-4 sm:grid-cols-3">
          {faqs.map((n) => (
            <div key={n} className="card p-5">
              <dt className="font-semibold text-ink">{t(`faq${n}Q`)}</dt>
              <dd className="mt-2 text-small text-ink-2">{t(`faq${n}A`)}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
