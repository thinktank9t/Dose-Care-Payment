"use client";

import { useCallback, useEffect, useId, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatBdt, formatDate, formatNumber } from "@/lib/format";
import { normalizeTrxId } from "@/lib/trx";
import { loadClaimPlans, quoteOffer, redeemOffer, submitClaim } from "@/lib/actions/claim";
import {
  BKASH_NUMBER,
  CLAIM_CODE_KEY,
  byDuration,
  isClaimCode,
  isValidEmail,
  parseDuration,
  type ClaimPlan,
} from "@/lib/premium-claim";
import { CopyButton } from "./CopyButton";
import { PlayStoreLink } from "./PlayStoreLink";
import { Skeleton } from "./Skeleton";
import { Sparkle } from "./Sparkle";
import { Spinner } from "./Spinner";
import { useToast } from "./Toast";

type PlansState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; plans: ClaimPlan[] };

/** A finished claim shown on the card. Every other outcome is a toast. */
type Submission = { kind: "success"; period: string; until: string | null };

type FieldErrors = { plan?: string; email?: string; trx?: string };

/** Periods that already have a translated name in the `plans` namespace. */
const NAMED_PERIODS = new Set(["monthly", "yearly"]);

export function ClaimPremiumForm({
  initialPlan,
  defaultEmail,
  aside,
}: {
  initialPlan?: string;
  /** The signed-in Google email, so the user does not have to retype it. */
  defaultEmail?: string | null;
  /** Sits under the payment summary: what's included, and billing. */
  aside?: ReactNode;
}) {
  const t = useTranslations("getPremium");
  const tApp = useTranslations("app");
  const tp = useTranslations("plans");
  const locale = useLocale() as Locale;
  const fieldId = useId();

  const [plansState, setPlansState] = useState<PlansState>({ status: "loading" });
  const [period, setPeriod] = useState<string | null>(null);
  const prefilledEmail = defaultEmail?.trim() ?? "";
  const [email, setEmail] = useState(prefilledEmail);
  const [trxId, setTrxId] = useState("");
  const [draftCode, setDraftCode] = useState("");
  const [appliedCode, setAppliedCode] = useState("");
  const [quote, setQuote] = useState<{
    code: string;
    listAmount: number;
    discountAmount: number;
    amountDue: number;
  } | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submission, setSubmission] = useState<Submission | null>(null);
  const toast = useToast();
  const router = useRouter();
  const signedIn = prefilledEmail !== "";

  const loadPlans = useCallback(async () => {
    setPlansState({ status: "loading" });
    try {
      const plans = (await loadClaimPlans()).sort(byDuration);
      setPlansState({ status: "ready", plans });
      // Preselect whatever the visitor clicked on the pricing cards.
      setPeriod((current) => {
        if (current && plans.some((p) => p.period === current)) return current;
        return plans.some((p) => p.period === initialPlan) ? initialPlan! : null;
      });
    } catch {
      setPlansState({ status: "error" });
    }
  }, [initialPlan]);

  useEffect(() => {
    void loadPlans();
  }, [loadPlans]);

  useEffect(() => {
    if (!period) {
      setQuote(null);
      return;
    }
    let cancel = false;
    void quoteOffer({ period, code: appliedCode }).then((next) => {
      if (!cancel) setQuote(next);
    });
    return () => {
      cancel = true;
    };
  }, [period, appliedCode]);

  const plans = plansState.status === "ready" ? plansState.plans : [];
  const selected = plans.find((p) => p.period === period) ?? null;
  const amountDue = quote?.amountDue ?? selected?.amount ?? null;
  const free = quote?.code === "OK" && amountDue === 0;
  const couponBlocked =
    appliedCode !== "" &&
    (quote?.code === "COUPON_INVALID" || quote?.code === "COUPON_LIMIT");
  const offerCode = quote?.code === "OK" ? appliedCode : "";
  const numberUnset = !BKASH_NUMBER && !free;
  const disabled = numberUnset || plansState.status !== "ready" || plans.length === 0;

  const planName = (p: string) =>
    NAMED_PERIODS.has(p) ? tp(p) : p.charAt(0).toUpperCase() + p.slice(1);

  const durationLabel = (interval: string) => {
    const parsed = parseDuration(interval);
    if (!parsed) return interval;
    return t(`duration_${parsed.unit}`, { count: parsed.count });
  };

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    const trx = normalizeTrxId(trxId);
    const next: FieldErrors = {};

    if (!selected || amountDue === null) next.plan = t("errPlanRequired");
    if (!trimmedEmail) next.email = t("errEmailRequired");
    else if (!isValidEmail(trimmedEmail)) next.email = t("errEmailInvalid");
    if (!free && !trx) next.trx = t("errTrxRequired");

    setErrors(next);
    setSubmission(null);
    if (couponBlocked || Object.keys(next).length > 0 || !selected || amountDue === null) return;

    setSubmitting(true);
    const result = free
      ? await redeemOffer({ period: selected.period, code: offerCode })
      : await submitClaim({
          email: trimmedEmail,
          trxId: trx,
          amount: amountDue,
          period: selected.period,
          code: offerCode,
        });
    setSubmitting(false);

    if (result.code === "TRANSPORT") {
      toast.show({ tone: "error", text: t("errNetwork"), testId: "claim-error" });
      return;
    }
    if (result.code === "SUCCESS") {
      const donePeriod = result.plan_period ?? selected.period;
      const until = result.premium_until ?? null;
      // Clear the TrxID: the claim is spent and must not be sent twice.
      setEmail(prefilledEmail);
      setTrxId("");
      setDraftCode("");
      setAppliedCode("");
      toast.show({
        tone: "success",
        testId: "claim-success-toast",
        text: until
          ? t.rich("successBody", { plan: planName(donePeriod), date: formatDate(until, locale), b })
          : t.rich("successBodyNoDate", { plan: planName(donePeriod), b }),
      });
      // Stay on the success card so a buyer who does not have the phone app
      // yet can open Google Play. Billing is one tap away for signed-in users.
      setSubmission({ kind: "success", period: donePeriod, until });
      return;
    }
    if (result.saved) {
      // Not arrived yet, but the request is kept and listed under billing.
      setTrxId("");
      toast.show({ tone: "info", text: t("claimSaved"), testId: "claim-saved" });
      router.push("/account");
      return;
    }

    const mapped = isClaimCode(result.code) ? t(CLAIM_CODE_KEY[result.code]) : null;
    toast.show({
      tone: "error",
      text: mapped ?? result.message ?? t("errUnknown"),
      testId: "claim-error",
    });
  }

  const amountBdt = amountDue === null ? "—" : formatBdt(amountDue, locale);
  const listAmount = quote?.listAmount ?? selected?.amount ?? null;
  const listBdt = listAmount === null ? "—" : formatBdt(listAmount, locale);
  const discount =
    quote?.code === "OK" && quote.discountAmount > 0 ? quote.discountAmount : 0;
  const discountBdt = formatBdt(discount, locale);
  const monthlyAmount = plans.find((plan) => plan.period === "monthly")?.amount;
  const summary = (
    <PaymentSummary
      planLabel={selected ? `${planName(selected.period)} (${durationLabel(selected.duration)})` : "—"}
      listBdt={listBdt}
      discountBdt={discountBdt}
      showDiscount={discount > 0}
      discountLabel={
        appliedCode && quote?.code === "OK"
          ? t("summaryDiscount", { code: appliedCode })
          : t("summaryDiscountAuto")
      }
      totalBdt={amountBdt}
      method={free ? t("summaryMethodFree") : t("summaryMethod")}
      title={t("summaryTitle")}
      live={t("summaryLive")}
      planCaption={t("summaryPlan")}
      listCaption={t("summaryList")}
      totalCaption={t("amountToSend")}
    />
  );

  function applyCoupon() {
    setAppliedCode(draftCode.trim());
  }

  function removeCoupon() {
    setDraftCode("");
    setAppliedCode("");
  }

  return (
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-12">
      <div className="flex min-w-0 flex-col gap-5 lg:col-span-7">
      {/* Step 1 — choose a plan */}
      <section className="card p-5">
        <Step n={1} title={t("step1")} locale={locale} />

        {plansState.status === "loading" ? (
          <div className="mt-4" role="status" aria-busy="true" data-testid="claim-plans-loading">
            <div className="shimmer grid gap-3 sm:grid-cols-2">
              {[0, 1].map((i) => (
                <Skeleton key={i} className="h-[86px]" />
              ))}
            </div>
            <p className="mt-4 flex items-center gap-2 text-small text-ink-3">
              <Spinner size={15} />
              {t("plansLoading")}
            </p>
          </div>
        ) : null}

        {plansState.status === "error" ? (
          <div className="mt-4 rounded-2xl bg-danger-soft px-4 py-4" role="alert">
            <p className="text-small text-danger">{t("plansError")}</p>
            <button type="button" className="btn btn-secondary btn-sm mt-3" onClick={() => void loadPlans()}>
              {t("plansRetry")}
            </button>
          </div>
        ) : null}

        {plansState.status === "ready" && plans.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-bg-alt px-4 py-3 text-small text-ink-2" role="status">
            {t("plansEmpty")}
          </p>
        ) : null}

        {plansState.status === "ready" && plans.length > 0 ? (
          <>
            <div
              className="mt-4 grid gap-3 sm:grid-cols-2"
              role="radiogroup"
              aria-label={t("planLabel")}
              aria-describedby={errors.plan ? `${fieldId}-plan-error` : undefined}
            >
              {plans.map((plan) => {
                const isSelected = plan.period === period;
                const bestValue =
                  plan.period === "yearly" &&
                  monthlyAmount !== undefined &&
                  plan.amount < monthlyAmount * 12;
                return (
                  <label
                    key={plan.period}
                    className={`flex cursor-pointer flex-col gap-1 rounded-xl border px-4 py-4 transition-colors ${
                      isSelected
                        ? "border-2 border-accent bg-accent-soft/40"
                        : "border-line bg-surface hover:border-ink-3"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <span className="font-heading text-[16px] text-ink">
                          {planName(plan.period)}
                        </span>
                        {bestValue ? (
                          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-bold tracking-wide text-accent-ink">
                            {t("planValue")}
                          </span>
                        ) : null}
                      </span>
                      <input
                        type="radio"
                        name="plan"
                        value={plan.period}
                        checked={isSelected}
                        onChange={() => {
                          setPeriod(plan.period);
                          setErrors((e) => ({ ...e, plan: undefined }));
                        }}
                        className="h-5 w-5 accent-[var(--accent)]"
                        data-testid={`claim-plan-${plan.period}`}
                      />
                    </span>
                    <span className="font-heading text-[22px] text-ink">
                      {formatBdt(plan.amount, locale)}
                    </span>
                    <span className="text-small text-ink-2">{durationLabel(plan.duration)}</span>
                  </label>
                );
              })}
            </div>
            {errors.plan ? (
              <p id={`${fieldId}-plan-error`} role="alert" className="mt-3 text-small text-danger">
                {errors.plan}
              </p>
            ) : null}
          </>
        ) : null}
      </section>

      {/* Step 2 — coupon, before any money is sent */}
      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Step n={2} title={t("step2")} locale={locale} optional={t("couponOptional")} />
          <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-accent-ink">
            {t("couponBeforePay")}
          </span>
        </div>
        <p className="mt-2 pl-9 text-small text-ink-2">{t("couponApplyHelp")}</p>
        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <div className="min-w-0 flex-1">
          <input
            id={`${fieldId}-code`}
            name="code"
            autoComplete="off"
            spellCheck={false}
            value={draftCode}
            onChange={(e) => setDraftCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyCoupon();
              }
            }}
            placeholder={t("couponPlaceholder")}
            className="field font-mono"
            disabled={disabled}
            aria-label={t("couponLabel")}
            data-testid="claim-code"
          />
          </div>
          <button
            type="button"
            className="btn btn-secondary shrink-0"
            disabled={disabled}
            onClick={applyCoupon}
            data-testid="claim-apply"
          >
            {t("couponApply")}
          </button>
        </div>
        {appliedCode && quote?.code === "OK" && discount > 0 ? (
          <div
            className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-accent-soft/70 px-3.5 py-2.5"
            data-testid="claim-coupon-applied"
          >
            <p className="min-w-0 text-small text-ink">
              <span className="font-semibold">{t("couponApplied", { code: appliedCode })}</span>
              <span className="ml-1.5 text-accent-ink">{t("couponOff", { amount: discountBdt })}</span>
            </p>
            <button
              type="button"
              className="shrink-0 text-small font-semibold text-ink-2 hover:text-danger"
              onClick={removeCoupon}
            >
              {t("couponRemove")}
            </button>
          </div>
        ) : null}
        {!appliedCode && quote?.code === "OK" && discount > 0 ? (
          <p className="mt-3 rounded-xl bg-accent-soft/70 px-3.5 py-2.5 text-small text-accent-ink" role="status">
            {t("couponAuto")}
          </p>
        ) : null}
        {couponBlocked ? (
          <p className="mt-3 rounded-xl bg-danger-soft px-3.5 py-2.5 text-small text-danger" role="alert">
            {quote?.code === "COUPON_LIMIT" ? t("codeCouponLimit") : t("codeCouponInvalid")}
          </p>
        ) : null}
      </section>

      <div className="lg:hidden">{summary}</div>

      {/* Step 3 — activate */}
      <section className="card p-5">
        <Step n={3} title={t("step3")} locale={locale} />

        {submission ? (
          <div className="mt-4" data-testid="claim-success" aria-live="polite">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
              <Sparkle size={18} />
            </span>
            <h3 className="mt-4">{t("successTitle")}</h3>
            <p className="mt-3 text-ink-2">
              {submission.until
                ? t.rich("successBody", {
                    plan: planName(submission.period),
                    date: formatDate(submission.until, locale),
                    b,
                  })
                : t.rich("successBodyNoDate", { plan: planName(submission.period), b })}
            </p>
            <p className="mt-3 rounded-2xl bg-accent-soft px-4 py-3 text-small text-accent-ink">
              {t("successRestart")}
            </p>
            <p className="mt-3 text-small text-ink-2">{t("successApp")}</p>
            <div className="mt-4">
              <PlayStoreLink pendingLabel={tApp("playStore")} testId="claim-play-store-link" />
            </div>
            <p className="mt-3 text-small text-ink-2" data-testid="iphone-home-note">
              {tApp("iphoneHome")}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              {signedIn ? (
                <Link href="/account" className="btn btn-primary" data-testid="claim-open-billing">
                  {t("successBilling")}
                </Link>
              ) : null}
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSubmission(null)}
              >
                {t("successAgain")}
              </button>
            </div>
          </div>
        ) : (
          <form className="mt-4 space-y-5" onSubmit={onSubmit} noValidate aria-busy={submitting}>
            {numberUnset ? (
              <p className="rounded-2xl bg-danger-soft px-4 py-4 text-small text-danger" role="alert" data-testid="claim-number-unset">
                {t("errNumberUnset")}
              </p>
            ) : free ? (
              <div className="rounded-xl bg-accent-soft px-4 py-4" data-testid="claim-free">
                <p className="font-semibold text-accent-ink">{t("freeTitle")}</p>
                <p className="mt-1 text-small text-ink-2">{t("freeBody")}</p>
              </div>
            ) : (
              <div className="rounded-xl bg-bg-alt/70 px-4 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-small text-ink-2">{t("bkashNumber")}</p>
                    <p className="mt-0.5 font-mono text-[16px] tracking-wide text-ink">{BKASH_NUMBER}</p>
                  </div>
                  <CopyButton value={BKASH_NUMBER} />
                </div>
                <p className="mt-2.5 text-small text-ink-2">
                  {selected
                    ? t.rich("sendHint", { amount: amountBdt, b })
                    : t.rich("instr1NoPlan", { number: BKASH_NUMBER, b })}
                </p>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`${fieldId}-email`} className="block text-small font-semibold text-ink">
                {t("emailLabel")}
              </label>
              <input
                // Autofill / password-manager extensions add attributes (e.g.
                // data-has-listeners) before React hydrates. Ignore attribute
                // differences on this one field only.
                suppressHydrationWarning
                id={`${fieldId}-email`}
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                spellCheck={false}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrors((prev) => ({ ...prev, email: undefined }));
                }}
                placeholder={t("emailPlaceholder")}
                className="field mt-2"
                disabled={disabled}
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={errors.email ? `${fieldId}-email-error` : `${fieldId}-email-hint`}
                data-testid="claim-email"
              />
              {errors.email ? (
                <p id={`${fieldId}-email-error`} role="alert" className="mt-2 text-small text-danger">
                  {errors.email}
                </p>
              ) : (
                <p id={`${fieldId}-email-hint`} className="mt-2 text-small text-ink-2">
                  {prefilledEmail ? t("emailHintPrefilled") : t("emailHint")}
                </p>
              )}
            </div>

            {free ? null : (
            <div>
              <label htmlFor={`${fieldId}-trx`} className="block text-small font-semibold text-ink">
                {t("trxLabel")}
              </label>
              <input
                // Autofill / password-manager extensions add attributes (e.g.
                // data-has-listeners) before React hydrates. Ignore attribute
                // differences on this one field only.
                suppressHydrationWarning
                id={`${fieldId}-trx`}
                name="trxId"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={20}
                value={trxId}
                onChange={(e) => {
                  setTrxId(normalizeTrxId(e.target.value));
                  setErrors((prev) => ({ ...prev, trx: undefined }));
                }}
                placeholder={t("trxPlaceholder")}
                className="field mt-2 font-mono tracking-[0.15em]"
                disabled={disabled}
                aria-invalid={errors.trx ? true : undefined}
                aria-describedby={errors.trx ? `${fieldId}-trx-error` : `${fieldId}-trx-hint`}
                data-testid="claim-trx"
              />
              {errors.trx ? (
                <p id={`${fieldId}-trx-error`} role="alert" className="mt-2 text-small text-danger">
                  {errors.trx}
                </p>
              ) : (
                <p id={`${fieldId}-trx-hint`} className="mt-2 text-small text-ink-2">
                  {t("trxHint")}
                </p>
              )}
            </div>
            )}
            </div>

            {/* Same rule as the medicine form: on a phone the button sticks
                directly above the tab bar while this step is on screen, on a
                solid band the size of the card's padding, never under the bar. */}
            <div className="sticky bottom-[var(--tabbar-h,0px)] z-10 -mx-5 bg-surface px-5 py-3 md:static md:mx-0 md:bg-transparent md:p-0">
              <button
                type="submit"
                className="btn btn-primary w-full"
                disabled={submitting || disabled || couponBlocked}
                data-testid="claim-submit"
              >
                {submitting ? <Spinner /> : null}
                {submitting ? t("submitting") : free ? t("submitFree") : t("submit")}
              </button>
            </div>
          </form>
        )}
      </section>
      </div>

      <aside className="hidden min-w-0 flex-col gap-4 lg:col-span-5 lg:sticky lg:top-24 lg:flex">
        {summary}
        {aside}
      </aside>
      {aside ? <div className="flex flex-col gap-4 lg:hidden">{aside}</div> : null}
    </div>
  );
}

function b(chunks: React.ReactNode) {
  return <strong className="text-ink">{chunks}</strong>;
}

function Step({
  n,
  title,
  locale,
  optional,
}: {
  n: number;
  title: string;
  locale: Locale;
  optional?: string;
}) {
  return (
    <h2 className="flex items-center gap-3 font-heading text-[16px] leading-6">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft font-heading text-[12px] text-accent-ink">
        {formatNumber(n, locale)}
      </span>
      <span>
        {title}
        {optional ? <span className="ml-1.5 text-small font-normal text-ink-2">{optional}</span> : null}
      </span>
    </h2>
  );
}

function PaymentSummary({
  title,
  live,
  planCaption,
  planLabel,
  listCaption,
  listBdt,
  showDiscount,
  discountLabel,
  discountBdt,
  totalCaption,
  totalBdt,
  method,
}: {
  title: string;
  live: string;
  planCaption: string;
  planLabel: string;
  listCaption: string;
  listBdt: string;
  showDiscount: boolean;
  discountLabel: string;
  discountBdt: string;
  totalCaption: string;
  totalBdt: string;
  method: string;
}) {
  return (
    <section className="card p-5" data-testid="claim-summary">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-heading text-[16px]">{title}</h2>
        <span className="rounded-full bg-bg-alt px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-ink-2">
          {live}
        </span>
      </div>
      <dl className="mt-4 space-y-3 text-small">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-ink-2">{planCaption}</dt>
          <dd className="text-right font-medium text-ink">{planLabel}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-ink-2">{listCaption}</dt>
          <dd className="font-mono text-ink">{listBdt}</dd>
        </div>
        {showDiscount ? (
          <div className="flex items-center justify-between gap-3">
            <dt className="text-accent-ink">{discountLabel}</dt>
            <dd className="font-mono text-accent-ink">{discountBdt}</dd>
          </div>
        ) : null}
      </dl>
      <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-bg-alt/70 px-4 py-4">
        <div>
          <p className="text-small text-ink-2">{totalCaption}</p>
          <p className="mt-0.5 text-small text-ink-3">{method}</p>
        </div>
        <p className="font-heading text-[28px] text-accent">{totalBdt}</p>
      </div>
    </section>
  );
}
