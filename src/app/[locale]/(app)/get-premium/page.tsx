import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ClaimPremiumForm } from "@/components/ClaimPremiumForm";
import { CheckStatusCard } from "@/components/CheckStatusCard";
import { ComingSoonBanner } from "@/components/ComingSoonBanner";
import { ComparisonTable } from "@/components/ComparisonTable";
import { PriceCards, PriceCardsSkeleton } from "@/components/PriceCards";
import { Icon } from "@/components/care/chrome";
import { getSession } from "@/lib/auth/session";
import { premiumComingSoon } from "@/lib/env";
import { Suspense } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("getPremium");
  const meta = await getTranslations("meta");
  const description = meta("premiumDescription");
  return {
    title: t("title"),
    description,
    // A page's openGraph replaces the layout's whole object, so repeat it.
    openGraph: {
      title: meta("premium"),
      description,
      siteName: meta("siteName"),
      type: "website",
    },
  };
}

export default async function GetPremiumPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ plan?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { plan } = await searchParams;
  const t = await getTranslations("getPremium");
  const tl = await getTranslations("landing");
  const comingSoon = premiumComingSoon();
  let email: string | null = null;
  try {
    email = (await getSession())?.email ?? null;
  } catch {
    // Prefill is a convenience; the form still works empty.
  }

  if (comingSoon) {
    return (
      <div className="container-page py-8 lg:py-10">
        <h1>{t("title")}</h1>
        <div className="mt-6">
          <ComingSoonBanner kind="premium" />
        </div>
        <div className="mt-8">
          <Suspense fallback={<PriceCardsSkeleton />}>
            <PriceCards />
          </Suspense>
        </div>
        <details className="group card mt-6" data-testid="premium-included">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 font-heading text-[16px] text-ink [&::-webkit-details-marker]:hidden">
            {tl("compareTitle")}
            <span className="shrink-0 text-ink-2 transition-transform group-open:rotate-90">
              <Icon name="chevron" size={18} />
            </span>
          </summary>
          <div className="mx-5 border-t border-line pb-1">
            <ComparisonTable bare />
          </div>
        </details>
        <div className="mt-6">
          <CheckStatusCard />
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-8 lg:py-10">
      <h1>{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-ink-2">{t("subtitle")}</p>

      <ClaimPremiumForm
        initialPlan={plan}
        defaultEmail={email}
        aside={
          <>
            <details className="group card" data-testid="premium-included">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 font-heading text-[16px] text-ink [&::-webkit-details-marker]:hidden">
                {tl("compareTitle")}
                <span className="shrink-0 text-ink-2 transition-transform group-open:rotate-90">
                  <Icon name="chevron" size={18} />
                </span>
              </summary>
              <div className="mx-5 border-t border-line pb-1">
                <ComparisonTable bare />
              </div>
            </details>
            <CheckStatusCard />
          </>
        }
      />
    </div>
  );
}
