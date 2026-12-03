import { setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { isPlanPeriod } from "@/lib/plans";

/**
 * The pay form was a second checkout. Get Premium is the only one, so an old
 * link lands there and keeps a chosen plan.
 */
export default async function PayPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ plan?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { plan } = await searchParams;
  const href = isPlanPeriod(plan) ? `/get-premium?plan=${plan}` : "/get-premium";
  redirect({ href, locale });
}
