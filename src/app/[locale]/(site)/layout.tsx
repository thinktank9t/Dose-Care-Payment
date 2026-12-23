import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Backdrop } from "@/components/Backdrop";
import { ComingSoonBanner } from "@/components/ComingSoonBanner";
import { premiumComingSoon } from "@/lib/env";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  const comingSoon = premiumComingSoon();
  return (
    <div className="flex min-h-svh flex-1 flex-col">
      <Header />
      <main id="main" className="relative isolate flex-1">
        <Backdrop />
        {comingSoon ? (
          <div className="container-page pt-6">
            <ComingSoonBanner />
          </div>
        ) : null}
        {children}
      </main>
      <Footer />
    </div>
  );
}
