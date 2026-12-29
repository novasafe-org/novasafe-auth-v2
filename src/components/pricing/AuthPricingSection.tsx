import { useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Check, Minus, Shield, Sparkles } from "lucide-react";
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

const comparisonRows = [
  { feature: "Up to 50 passwords & passkeys", free: true, pro: false },
  { feature: "Unlimited passwords, passkeys & notes", free: false, pro: true },
  { feature: "Single device", free: true, pro: false },
  { feature: "Sync across every device", free: false, pro: true },
  { feature: "Built-in authenticator", free: true, pro: true },
  { feature: "Zero-knowledge encryption", free: true, pro: true },
  { feature: "Browser extension", free: true, pro: true },
  { feature: "Secure sharing", free: false, pro: true },
  { feature: "Encrypted file attachments", free: false, pro: true },
  { feature: "Priority support", free: false, pro: true },
  { feature: "Early access to new features", free: false, pro: true },
] as const;

type SignupPlan = "free" | "pro";

function PlanMark({ included }: { included: boolean }) {
  if (!included) {
    return (
      <span
        className="inline-flex h-4 w-4 items-center justify-center text-muted-foreground/70"
        aria-label="Not included"
      >
        <Minus className="h-3 w-3" />
      </span>
    );
  }
  return (
    <span
      className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-primary/10 text-primary"
      aria-label="Included"
    >
      <Check className="h-2.5 w-2.5" />
    </span>
  );
}

function SignupPricingPanel({ id }: { id: string }) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const search = useRouterState({ select: (state) => state.location.search });
  const [cycle, setCycle] = useState<Cycle>("yearly");
  const plan: SignupPlan = pathname.startsWith("/signup/pro") ? "pro" : "free";
  const price = proPrice[cycle];

  const choosePlan = (next: SignupPlan) => {
    if (next === plan) return;
    void navigate({
      to: next === "pro" ? "/signup/pro" : "/signup",
      search,
    });
  };

  return (
    <section
      id={id}
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-[28px] border border-border bg-card p-5 text-foreground shadow-sm lg:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
            Pricing
          </div>
          <h2 className="mt-1 text-[20px] font-semibold leading-tight tracking-tight">
            Simple pricing. <span className="text-primary">Sealed by default.</span>
          </h2>
        </div>
        <div className="flex shrink-0 items-center gap-1 rounded-full border border-border bg-background p-1">
          {(["monthly", "yearly"] as Cycle[]).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setCycle(option)}
              className={cn(
                "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
                cycle === option
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {option === "monthly" ? "Monthly" : "Yearly"}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 min-h-0 flex-1 overflow-hidden rounded-2xl border border-border">
        <div className="grid grid-cols-[minmax(0,1.4fr)_4.25rem_5.25rem] border-b border-border bg-secondary/60 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <div>Features</div>
          <div className="text-center">Free</div>
          <div className="text-center text-primary">Pro</div>
        </div>
        <div className="grid grid-cols-[minmax(0,1.4fr)_4.25rem_5.25rem] border-b border-border px-3 py-1.5">
          <div className="text-[12px] text-muted-foreground">Price</div>
          <div className="text-center text-[13px] font-semibold">$0</div>
          <div className="text-center">
            <div className="text-[13px] font-semibold leading-none">{price.amt}</div>
            <div className="mt-0.5 text-[10px] text-muted-foreground">{price.per}</div>
          </div>
        </div>
        <ul>
          {comparisonRows.map((row) => (
            <li
              key={row.feature}
              className="grid grid-cols-[minmax(0,1.4fr)_4.25rem_5.25rem] items-center border-b border-border/70 px-3 py-1 last:border-b-0"
            >
              <span className="pr-2 text-[12px] leading-snug text-foreground">{row.feature}</span>
              <span className="flex justify-center">
                <PlanMark included={row.free} />
              </span>
              <span className="flex justify-center">
                <PlanMark included={row.pro} />
              </span>
            </li>
          ))}
        </ul>
      </div>

      <fieldset className="mt-3 shrink-0">
        <legend className="mb-1.5 text-[12px] font-medium text-muted-foreground">
          Choose a plan to continue
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { id: "free", label: "Free", detail: "No payment" },
              { id: "pro", label: "Pro", detail: "Payment after signup" },
            ] as const
          ).map((option) => (
            <label
              key={option.id}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 transition-colors",
                plan === option.id ? "border-primary bg-primary/5" : "border-border bg-background",
              )}
            >
              <input
                type="radio"
                name="signup-plan"
                value={option.id}
                checked={plan === option.id}
                onChange={() => choosePlan(option.id)}
                className="h-4 w-4 accent-primary"
              />
              <span>
                <span className="block text-[13px] font-semibold">{option.label}</span>
                <span className="block text-[11px] text-muted-foreground">{option.detail}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </section>
  );
}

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
                  cycle === option
                    ? "bg-ink text-background shadow-sm"
                    : "text-ink-soft hover:text-ink",
                )}
              >
                {option === "monthly" ? "Monthly" : "Yearly · save 16%"}
              </button>
            ))}
          </div>
        </div>
      )}

      <div
        className={cn(
          "grid gap-6",
          stacked ? "mt-6 grid-cols-1" : "mx-auto mt-10 max-w-3xl sm:grid-cols-2",
        )}
      >
        <div
          className={cn(
            "relative rounded-3xl border border-border/70 bg-card shadow-sm",
            stacked ? "p-6" : "p-8",
          )}
        >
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
        AES-256-GCM end-to-end encryption · 30-day refund on monthly and yearly plans · Cancel anytime
      </div>
      <p
        className={cn(
          "text-center text-[12.5px] text-ink-soft",
          stacked ? "mt-3" : "mx-auto mt-3 max-w-3xl",
        )}
      >
        Our order process is conducted by our online reseller Paddle.com. Paddle.com is the Merchant of Record for all our orders.
      </p>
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
    return <SignupPricingPanel id={id} />;
  }

  return (
    <section id={id} className="ns-landing border-t border-border/70 py-16 sm:py-20">
      <div className="container">
        <div className="mx-auto max-w-2xl text-center">
          <div className="text-[11.5px] font-semibold uppercase tracking-wider text-primary">
            Pricing
          </div>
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
                      cycle === option
                        ? "bg-ink text-background shadow-sm"
                        : "text-ink-soft hover:text-ink",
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
