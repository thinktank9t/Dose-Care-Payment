"use client";

import { playStore } from "@/lib/env";

/** A plain play triangle, in one colour — not Google's badge artwork. */
export function PlayGlyph({ size = 17 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M6 3.2v17.6a1.2 1.2 0 0 0 1.82 1.03l14.6-8.8a1.2 1.2 0 0 0 0-2.06L7.82 2.17A1.2 1.2 0 0 0 6 3.2z" />
    </svg>
  );
}

/**
 * Official "Get it on Google Play" badge. English artwork on every locale.
 * The PNG already includes Google's clear space, so the image is shown as-is.
 * Height 60px keeps the badge itself above the 28px minimum. Compact uses 40px
 * so a phone banner or the desktop header can stay slim without dropping below
 * that floor.
 */
export function PlayBadge({ compact = false }: { compact?: boolean }) {
  const height = compact ? "h-10 w-auto" : "h-[60px] w-auto";
  return (
    // Official store artwork; next/image would recompress it.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/google-play-badge-en.png"
      alt="Get it on Google Play"
      width={646}
      height={250}
      className={height}
    />
  );
}

/**
 * Live Play listing link, or the inert coming-soon control when the URL is
 * still a placeholder. Safe in client components: `playStore()` reads a
 * NEXT_PUBLIC_ value that Next inlines at build time.
 */
export function PlayStoreLink({
  pendingLabel,
  compact = false,
  testId = "play-store-link",
}: {
  pendingLabel: string;
  compact?: boolean;
  testId?: string;
}) {
  const { url, isPlaceholder } = playStore();

  if (isPlaceholder) {
    return (
      <span
        className="btn btn-secondary cursor-not-allowed opacity-60"
        aria-disabled="true"
        data-testid="play-store-pending"
      >
        <PlayGlyph />
        {pendingLabel}
      </span>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      data-testid={testId}
    >
      <PlayBadge compact={compact} />
    </a>
  );
}
