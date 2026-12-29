import type { ReactNode } from "react";
import { LegalLinks } from "@/components/auth/LegalLinks";
import { buildLandingUrl, buildLoginUrl } from "@/config";

export function PublicPageShell({ children }: { children: ReactNode }) {
  const home = buildLandingUrl();
  const signIn = buildLoginUrl();

  return (
    <div className="ns-landing min-h-screen bg-background text-foreground">
      <header className="border-b border-border/70">
        <div className="container flex h-16 items-center justify-between">
          <a href={home} className="flex items-center gap-2.5">
            <img src="/brand-icon.png" alt="" aria-hidden className="h-8 w-8 rounded-lg object-cover" />
            <span className="text-[17px] font-semibold tracking-tight text-ink">
              Nova<span className="text-primary">Safe</span>
            </span>
          </a>
          <nav className="flex items-center gap-4 text-[13px] font-medium text-ink-soft">
            <a href="/pricing" className="hover:text-primary">
              Pricing
            </a>
            <a href={signIn} className="hover:text-primary">
              Sign in
            </a>
          </nav>
        </div>
      </header>
      <main>{children}</main>
      <footer className="border-t border-border/70 py-8">
        <div className="container flex flex-wrap items-center justify-center gap-4 text-[13px] text-ink-soft">
          <LegalLinks />
        </div>
      </footer>
    </div>
  );
}
