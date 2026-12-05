"use client";

import { Onboarding } from "@/components/care/Onboarding";
import { TodayScreen } from "@/components/care/TodayScreen";
import { useCare } from "@/components/care/store";

export default function HomePage() {
  const { ready, setupKnown, profile } = useCare();
  // Wait for the account pull before choosing a screen. A returning person
  // whose browser has no saved setup would otherwise see the welcome slides
  // for a moment, then jump to Today once medicines or profile fields arrive.
  if (!ready || !setupKnown) return <div className="min-h-svh" />;
  if (!profile.onboarded) return <Onboarding />;
  return <TodayScreen />;
}
