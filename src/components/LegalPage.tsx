import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import type { Locale } from "@/i18n/routing";
import { supportEmail } from "@/lib/env";
import { formatDate } from "@/lib/format";

type Kind = "privacy" | "terms" | "refund";

const PUBLISHED: Record<Kind, string> = {
  privacy: "2026-12-09",
  terms: "2026-12-09",
  refund: "2026-12-06",
};

const PRIVACY_SECTIONS = [
  "who",
  "youGive",
  "onYourPhone",
  "automatic",
  "payments",
  "why",
  "sharing",
  "retention",
  "delete",
  "children",
  "changes",
  "contact",
] as const;

const TERMS_SECTIONS = [
  "who",
  "service",
  "account",
  "caregivers",
  "premium",
  "refunds",
  "end",
  "changes",
  "law",
  "contact",
] as const;

function sectionKey(kind: Kind, id: string, part: "Title" | "Body") {
  return `${kind}${id.charAt(0).toUpperCase()}${id.slice(1)}${part}`;
}

/**
 * Privacy and terms are titled sections. Refund stays one paragraph.
 * `embedded` is the copy shown inside the phone app: same text, no page title,
 * because the app sheet already has one.
 */
export async function LegalPage({
  kind,
  embedded = false,
}: {
  kind: Kind;
  embedded?: boolean;
}) {
  const t = await getTranslations("legal");
  const locale = (await getLocale()) as Locale;
  const email = supportEmail();
  const rich = {
    email,
    a: (chunks: ReactNode) => (
      <a href={`mailto:${email}`} className="text-accent-ink underline">
        {chunks}
      </a>
    ),
  };
  const sections =
    kind === "privacy" ? PRIVACY_SECTIONS : kind === "terms" ? TERMS_SECTIONS : [];

  return (
    <article
      className={
        embedded
          ? "prose-legal px-4 py-2"
          : "container-page prose-legal max-w-3xl py-12"
      }
    >
      {embedded ? null : <h1>{t(`${kind}Title`)}</h1>}
      <p className="text-body-lg">{t(`${kind}Intro`)}</p>
      {sections.length > 0 ? (
        sections.map((id) => (
          <section key={id} id={id === "delete" ? "delete-account" : undefined}>
            <h2>{t(sectionKey(kind, id, "Title"))}</h2>
            <p>{t.rich(sectionKey(kind, id, "Body"), rich)}</p>
          </section>
        ))
      ) : (
        <p>{t.rich(`${kind}Body`, rich)}</p>
      )}
      <p className="text-small text-ink-3">
        {/* Bangla spells the month out: its short month names read as clipped. */}
        {t("lastUpdated", {
          date: formatDate(PUBLISHED[kind], locale, locale === "bn" ? "long" : "medium"),
        })}
      </p>
    </article>
  );
}
