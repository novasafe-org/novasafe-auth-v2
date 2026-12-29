import { useState } from "react";
import { Shield, Sparkles, Check } from "lucide-react";
import { cn } from "@/lib/utils";

type Cycle = "monthly" | "yearly";

const proPrice = {
  monthly: { amt: "$3.99", per: "/month", sub: "Billed monthly" },
  yearly: { amt: "$39.99", per: "/year", sub: "$3.33/mo · save 16%" },
};

const freeFeatures = [
  "Up to 50 passwords & passkeys",
  "Single device",
  "Built-in authenticator",
  "Zero-knowledge encryption",
  "Browser extension",
];

const proFeatures = [
  "Unlimited passwords, passkeys & notes",
  "Sync across every device",
  "Secure sharing — end-to-end encrypted",
  "Encrypted file attachments",
  "Priority support",
  "Early access to new features",
];

function CheckList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-3 text-[14.5px] text-ink-soft">
          <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full bg-primary/10 text-primary">
            <Check className="h-3 w-3" />
          </span>
          {item}
        </li>
      ))}
    </ul>
  );
}

function PricingPlans({
  cycle,
  setCycle,
  stacked,
  cardsOnly = false,
}: {
  cycle: Cycle;
  setCycle: (cycle: Cycle) => void;
  stacked: boolean;
  cardsOnly?: boolean;
}) {
  const price = proPrice[cycle];

  return (
    <>
      {cardsOnly ? null : (
        <div className={cn("flex", stacked ? "justify-start" : "justify-center")}>
          <div className="flex items-center gap-1 rounded-full border border-border bg-card p-1 shadow-sm">
            {(["monthly", "yearly"] as Cycle[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setCycle(option)}
                className={cn(
                  "rounded-full px-4 py-1.5 text-[12.5px] font-semibold transition-all",
                  cycle === option ? "bg-ink text-background shadow-sm" : "text-ink-soft hover:text-ink",
                )}
              >
                {option === "monthly" ? "Monthly" : "Yearly · save 16%"}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className={cn("grid gap-6", stacked ? "mt-6 grid-cols-1" : "mx-auto mt-10 max-w-3xl sm:grid-cols-2")}>
        <div className={cn("relative rounded-3xl border border-border/70 bg-card shadow-sm", stacked ? "p-6" : "p-8")}>
          <div className="flex items-center gap-2 text-[12.5px] font-semibold uppercase tracking-wider text-ink-soft">
            <Sparkles className="h-3.5 w-3.5" /> Free
          </div>
          <div className="mt-4 flex items-baseline gap-1">
            <div className="text-[40px] font-semibold tracking-tight text-ink">$0</div>
            <div className="text-[13px] text-ink-soft">/forever</div>
          </div>
          <div className="text-[13px] text-ink-soft">For getting started</div>
          <a
            href="/signup"
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-card/60 px-5 py-3 text-[14px] font-semibold text-ink backdrop-blur transition-all hover:bg-secondary"
          >
            Create free account
          </a>
          <div className="mt-8 h-px bg-border/60" />
          <div className="mt-6">
            <CheckList items={freeFeatures} />
          </div>
        </div>

        <div
          className={cn(
            "relative overflow-hidden rounded-3xl border-2 border-primary/60 bg-gradient-to-b from-card to-surface-1 shadow-card",
            stacked ? "p-6" : "p-8",
          )}
        >
          <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-primary/20 blur-3xl" />
          <div className="absolute right-4 top-4 rounded-full bg-primary px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-primary-foreground">
            Recommended
          </div>
          <div className="relative">
            <div className="flex items-center gap-2 text-[12.5px] font-semibold uppercase tracking-wider text-primary">
              <Shield className="h-3.5 w-3.5" /> Pro
            </div>
            <div className="mt-4 flex items-baseline gap-1">
              <div className="text-[44px] font-semibold tracking-tight text-ink">{price.amt}</div>
              <div className="text-[13px] text-ink-soft">{price.per}</div>
            </div>
            <div className="text-[13px] text-ink-soft">{price.sub}</div>
            <a
              href="/signup/pro"
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 py-3 text-[14px] font-semibold text-background shadow-md transition-all hover:bg-ink/90 hover:shadow-lg"
            >
              Start with Pro
            </a>
            <div className="mt-8 h-px bg-border/60" />
            <div className="mt-6">
              <CheckList items={proFeatures} />
            </div>
          </div>
        </div>
      </div>

      <div
        className={cn(
          "rounded-2xl border border-border/60 bg-surface-1/60 p-4 text-center text-[12.5px] text-ink-soft",
          stacked ? "mt-6" : "mx-auto mt-6 max-w-3xl",
        )}
      >
        AES-256-GCM end-to-end encryption · 30-day refund · Cancel anytime
      </div>
    </>
  );
}

/** Plan cards copied from novasafe-landing-v2 Pricing.tsx, with the confirmed Pro prices. */
export function AuthPricingSection({
  id = "pricing",
  variant = "page",
}: {
  id?: string;
  variant?: "page" | "panel";
}) {
  const [cycle, setCycle] = useState<Cycle>("yearly");
  const stacked = variant === "panel";

  if (stacked) {
    return (
      <section id={id} className="ns-landing flex h-full min-h-0 flex-col overflow-y-auto rounded-[1.75rem] border border-border/70 bg-surface-1/40 p-6 lg:p-8">
        <div className="text-[11.5px] font-semibold uppercase tracking-wider text-primary">Pricing</div>
        <h2 className="mt-3 text-balance text-[28px] font-semibold leading-tight tracking-tight text-ink">
          Simple pricing. <span className="text-gradient-primary">Sealed by default.</span>
        </h2>
        <p className="mt-2 text-[14px] text-ink-soft">Pro is $3.99/month or $39.99/year.</p>
        <div className="mt-6">
          <PricingPlans cycle={cycle} setCycle={setCycle} stacked />
        </div>
      </section>
    );
  }

  return (
    <section id={id} className="ns-landing border-t border-border/70 py-16 sm:py-20">
      <div className="container">
        <div className="mx-auto max-w-2xl text-center">
          <div className="text-[11.5px] font-semibold uppercase tracking-wider text-primary">Pricing</div>
          <h2 className="mt-3 text-balance text-[32px] font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
            Simple pricing. <span className="text-gradient-primary">Sealed by default.</span>
          </h2>
          <div className="mt-6">
            <div className="flex justify-center">
              <div className="flex items-center gap-1 rounded-full border border-border bg-card p-1 shadow-sm">
                {(["monthly", "yearly"] as Cycle[]).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setCycle(option)}
                    className={cn(
                      "rounded-full px-4 py-1.5 text-[12.5px] font-semibold transition-all",
                      cycle === option ? "bg-ink text-background shadow-sm" : "text-ink-soft hover:text-ink",
                    )}
                  >
                    {option === "monthly" ? "Monthly" : "Yearly · save 16%"}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <PricingPlans cycle={cycle} setCycle={setCycle} stacked={false} cardsOnly />
      </div>
    </section>
  );
}
