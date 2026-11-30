import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link, redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/auth/session";
import { getRepo } from "@/lib/data/repo";
import { planStatus } from "@/lib/plan-status";
import { deriveEntitlement } from "@/lib/entitlement";
import { formatBdt, formatDate, formatDateTime, userReference } from "@/lib/format";
import { SectionLabel } from "@/components/SectionLabel";
import { Sparkle } from "@/components/Sparkle";
import { StatusPill } from "@/components/StatusPill";
import { ScreenHeader } from "@/components/care/chrome";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account");
  return { title: t("title") };
}

export default async function AccountPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  setRequestLocale(rawLocale);
  const locale = rawLocale as Locale;

  const current = await getCurrentUser();
  if (!current) {
    redirect({ href: "/sign-in?next=%2Faccount", locale });
    return null;
  }
  const { session, user } = current;

  const t = await getTranslations("account");
  const tp = await getTranslations("plans");
  const repo = await getRepo();
  const payments = await repo.listPaymentsForUser(user.id);
  const trialEndsAt = await repo.getTrialEndsAt(user.id);
  const entitlement = deriveEntitlement(
    {
      plan: user.plan,
      premiumUntil: user.premium_until,
      planPeriod: user.plan_period,
    },
    trialEndsAt,
  );
  const billing = planStatus(user);
  const kind =
    entitlement.state === "premium"
      ? "active"
      : entitlement.state === "trial"
        ? "trial"
        : billing.kind === "ended"
          ? "ended"
          : "free";

  const planLine = (() => {
    if (kind === "active" && billing.kind === "active") {
      const period = billing.period ? tp(billing.period) : null;
      const when = billing.until ? t("renews", { date: formatDate(billing.until, locale) }) : t("noExpiry");
      return period ? t("periodAndDate", { period, date: when }) : when;
    }
    if (kind === "trial" && entitlement.trialEndsAt) {
      return t("trialUntil", { date: formatDate(entitlement.trialEndsAt, locale) });
    }
    if (kind === "ended" && billing.kind === "ended") {
      return t("ended", { date: formatDate(billing.until, locale) });
    }
    return null;
  })();

  const cta = kind === "active" ? t("extend") : kind === "ended" ? t("renew") : t("getPremium");
  const title = kind === "active" ? t("premium") : kind === "trial" ? t("trial") : kind === "ended" ? t("freePlan") : t("freePlan");

  return (
    <div className="container-page py-8 lg:py-10">
      <div className="mx-auto max-w-2xl space-y-8">
        {/* The person's name and sign-out live on Profile; this page is only
            about the plan, so the app never shows two different names. */}
        <section>
          <ScreenHeader title={t("title")} backHref="/profile" />
          <p className="mt-2 break-all text-small text-ink-2">{t("signedInAs", { email: user.email ?? session.email ?? "" })}</p>
        </section>

        {/* Plan card */}
        <section className="card p-6" data-testid="plan-card" data-plan-status={kind}>
          <SectionLabel>{t("yourPlan")}</SectionLabel>
          <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2" data-testid="plan-title">
                {kind === "active" ? <Sparkle size={18} className="text-accent" /> : null}
                {title}
              </h2>
              {planLine ? (
                <p className="mt-2 text-ink-2" data-testid="plan-line">
                  {planLine}
                </p>
              ) : null}
            </div>
            <Link href="/pay" className="btn btn-primary btn-sm">
              <Sparkle size={14} />
              {cta}
            </Link>
          </div>
          <p className="mt-5 text-small text-ink-2">
            {t("userIdLabel")}: <span className="font-mono text-ink-2">{userReference(user.id)}</span>
          </p>
        </section>

        {/* Payments */}
        <section aria-labelledby="payments-h">
          <SectionLabel>{t("paymentsLabel")}</SectionLabel>
          <h2 id="payments-h" className="mt-2 text-[22px]">
            {t("paymentsTitle")}
          </h2>
          {payments.length === 0 ? (
            <p className="card mt-4 p-6 text-ink-2">{t("noPayments")}</p>
          ) : (
            <ul className="mt-4 space-y-3" data-testid="payments-list">
              {payments.map((p) => (
                <li key={p.id} className="card p-5" data-testid="payment-row" data-trx={p.trx_id}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-mono text-[16px] tracking-[0.1em] text-ink">{p.trx_id}</p>
                      <p className="mt-1 text-small text-ink-2">
                        {tp(p.plan_period)} · {formatBdt(p.amount_bdt, locale)}
                      </p>
                    </div>
                    <StatusPill status={p.status} />
                  </div>
                  <p className="mt-3 text-small text-ink-2">
                    {t("submitted", { date: formatDateTime(p.created_at, locale) })}
                    {p.verified_at ? ` · ${t("reviewed", { date: formatDateTime(p.verified_at, locale) })}` : ""}
                  </p>
                  {p.note ? (
                    <p className="mt-3 rounded-2xl bg-bg-alt/70 px-4 py-3 text-small text-ink-2">
                      <span className="label-micro block">{t("adminNote")}</span>
                      <span className="mt-1 block">{p.note}</span>
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
