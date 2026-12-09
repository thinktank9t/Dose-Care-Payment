import { cookies } from "next/headers";
import { loadCareSession } from "@/lib/load-entitlement";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import { AppShell } from "@/components/care/AppShell";
import { CareProvider } from "@/components/care/store";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { session, entitlement } = await loadCareSession();
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);

  return (
    <CareProvider session={session} entitlement={entitlement}>
      <AppShell theme={theme}>{children}</AppShell>
    </CareProvider>
  );
}
