import { ArrowLeft, ArrowRight, Check, Lock, ShieldCheck } from "lucide-react";

import type { PaywallCycle } from "@/lib/billing";
import { CHECKOUT_LEGAL_LINKS, LegalLinks } from "@/components/auth/LegalLinks";
import {
  computeYearlySavingsPercent,
  type ProCheckoutOutcome,
  useProCheckout,
} from "./useProCheckout";
import { ErrorBanner, GhostButton, PrimaryButton, Title } from "@/components/auth/primitives";
import { PlanToggle } from "./PlanToggle";
import { PlanCard } from "./PlanCard";
import { PlanComparison } from "./PlanComparison";

const PRO_FEATURES = [
  "Unlimited passwords, secure notes & cards",
  "Sync across web, iOS, Android & extension",
  "Encrypted CSV import / export & bulk paste",
  "Dark-web breach monitoring with priority alerts",
  "Priority recovery support, 24/7",
] as const;

const CHECKOUT_FEATURES = [
  "Unlimited passwords and devices",
  "Password history",
  "Dark-web breach monitoring",
  "Priority support",
] as const;

/* ------------------------------------------------------------------------- */
/* Public types                                                              */
/* ------------------------------------------------------------------------- */

export type PaywallOutcome = ProCheckoutOutcome;

interface PaywallCardProps {
  user: { id: string; email: string };
  onComplete: (outcome: PaywallOutcome) => void;
  onSkipToFree: () => void;
  /** Label for the secondary action (defaults to signup copy). */
  skipLabel?: string;
  /** `checkout` = centered upgrade flow; `signup` = marketing signup paywall. */
  variant?: "signup" | "checkout";
  /** Optional analytics ref forwarded from landing CTAs ("hero", "pricing", …). */
  ref?: string;
  next?: string;
  initialCycle?: PaywallCycle;
}

/* ------------------------------------------------------------------------- */
/* Component                                                                 */
/* ------------------------------------------------------------------------- */

export function PaywallCard({
  user,
  onComplete,
  onSkipToFree,
  skipLabel = "Continue with the free plan",
  variant = "signup",
  next,
  initialCycle,
}: PaywallCardProps) {
  const { stage, cycle, offerings, plan, error, purchasing, isReady, setCycle, startPurchase, reload } =
    useProCheckout(user, { flow: "signup", next, initialCycle });

  if (stage.kind === "configuration-missing") {
    return (
      <ConfigurationMissing
        onSkipToFree={() => {
          onSkipToFree();
          onComplete({ status: "skipped", reason: "configuration-missing" });
        }}
      />
    );
  }

  if (stage.kind === "fatal") {
    return (
      <FatalState
        message={stage.message}
        onRetry={reload}
        onSkipToFree={() => {
          onSkipToFree();
          onComplete({ status: "skipped", reason: "configuration-missing" });
        }}
      />
    );
  }

  const isCheckout = variant === "checkout";
  const savingsPercent = computeYearlySavingsPercent(
    offerings?.monthly ?? null,
    offerings?.yearly ?? null,
  );

  return (
    <div className="w-full space-y-5">
      {isCheckout ? (
        <div className="text-center space-y-4">
          <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-foreground sm:text-[28px]">
            Upgrade to NovaSafe Pro
          </h1>
          <ul className="mx-auto max-w-[320px] space-y-2 text-left text-[13px] text-muted-foreground">
            {CHECKOUT_FEATURES.map((feature) => (
              <li key={feature} className="flex items-start gap-2">
                <Check className="h-3.5 w-3.5 text-success mt-0.5 shrink-0" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          <Title
            eyebrow="Pro plan"
            title="Unlock the full NovaSafe vault."
            sub="Encrypted everywhere, syncing everywhere — and supporting an indie team that builds in public."
          />
          <PlanComparison />
        </>
      )}

      <div className="w-full space-y-4">
        <PlanToggle
          value={cycle}
          onChange={setCycle}
          disabled={purchasing || !isReady}
          yearlySavingsLabel={savingsPercent ? `Save ${savingsPercent}%` : undefined}
          fullWidth
        />

        <PlanCard
          plan={
            plan ?? {
              packageId: "loading",
              cycle,
              priceLabel: "—",
              periodLabel: cycle === "yearly" ? "/year" : "/month",
            }
          }
          features={isCheckout ? CHECKOUT_FEATURES : PRO_FEATURES}
          loading={!plan || stage.kind === "loading"}
        />

                {error && <ErrorBanner message={error} />}
        
        <PrimaryButton
          type="button"
          onClick={startPurchase}
          loading={purchasing}
          disabled={!plan || !isReady || purchasing}
        >
          {stage.kind === "purchasing" ? (
            "Opening secure checkout…"
          ) : (
            <>
              Start NovaSafe Pro <ArrowRight className="h-4 w-4" />
            </>
          )}
        </PrimaryButton>

        <button
          type="button"
          onClick={() => {
            onSkipToFree();
            onComplete({ status: "skipped", reason: "user-chose-free" });
          }}
          disabled={purchasing}
          className="text-[12px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 self-center w-full justify-center transition-colors disabled:opacity-60"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {skipLabel}
        </button>

        <div className="w-full rounded-xl border border-border bg-secondary p-3 text-[12px] text-muted-foreground flex items-start gap-2">
          <ShieldCheck className="h-4 w-4 text-success mt-0.5 shrink-0" />
          <span>
            Cancel any time from the app · Receipts emailed to{" "}
            <span className="text-foreground font-medium">{user.email}</span>
          </span>
        </div>

        <div className="text-[11px] text-muted-foreground inline-flex items-center gap-1.5 w-full justify-center">
          <Lock className="h-3 w-3" /> Paddle.com is the Merchant of Record · Powered by RevenueCat
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] text-muted-foreground">
          <LegalLinks links={CHECKOUT_LEGAL_LINKS} />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------- */
/* Sub-states                                                                */
/* ------------------------------------------------------------------------- */

function ConfigurationMissing({ onSkipToFree }: { onSkipToFree: () => void }) {
  return (
    <>
      <Title
        eyebrow="Pro plan"
        title="Pro checkout is unavailable."
        sub="We can't start a Pro subscription right now. Please try again later."
      />
      <PrimaryButton type="button" onClick={onSkipToFree}>
        Return to the app <ArrowRight className="h-4 w-4" />
      </PrimaryButton>
    </>
  );
}

function FatalState({
  message,
  onRetry,
  onSkipToFree,
}: {
  message: string;
  onRetry: () => void;
  onSkipToFree: () => void;
}) {
  return (
    <>
      <Title eyebrow="Pro plan" title="We couldn't reach the payment service." sub={message} />
      <PrimaryButton type="button" onClick={onRetry}>
        Try again
      </PrimaryButton>
      <GhostButton type="button" onClick={onSkipToFree}>
        Continue with the free plan <ArrowRight className="h-4 w-4" />
      </GhostButton>
    </>
  );
}
