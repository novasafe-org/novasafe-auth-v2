import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { ArrowRight, Loader2 } from "lucide-react";
import { z } from "zod";

import { AuthShell } from "@/components/auth/AuthShell";
import { CheckoutShell } from "@/components/auth/CheckoutShell";
import { PaywallCard } from "@/components/auth/paywall/PaywallCard";
import { ProFailureCard } from "@/components/auth/paywall/ProFailureCard";
import { ProSuccessCard } from "@/components/auth/paywall/ProSuccessCard";
import { ProUpgradeCheckout } from "@/components/auth/paywall/ProUpgradeCheckout";
import { confirmWithRetry } from "@/components/auth/paywall/useProCheckout";
import { GhostButton, PrimaryButton, Section, Title } from "@/components/auth/primitives";
import { WelcomeCard } from "@/components/auth/screens/WelcomeCard";
import { appConfig, AUTH_PATH, buildLoginUrl } from "@/config";
import { loadCheckoutReturnSessionAction, type SubscriptionSnapshot } from "@/lib/billing";
import {
  CHECKOUT_ERROR_MESSAGES,
  parseCycle,
  parseErrorCode,
  parseFlow,
} from "@/lib/billing/checkout-urls";

/**
 * `/billing/complete` — where the hosted checkout returns.
 * Confirms a paid subscription, or lets the user retry after cancelling.
 */

const searchSchema = z.object({
  status: z.enum(["success", "pending", "cancelled", "error"]).catch("cancelled"),
  cycle: z.enum(["monthly", "yearly"]).optional().catch(undefined),
  flow: z.enum(["signup", "upgrade"]).optional().catch(undefined),
  code: z.string().max(32).optional().catch(undefined),
  next: z.string().url().optional().catch(undefined),
});

export const Route = createFileRoute("/billing/complete")({
  validateSearch: (search) => searchSchema.parse(search),
  loader: async ({ location }) => {
    const search = searchSchema.parse(location.search);
    const result = await loadCheckoutReturnSessionAction({
      data: { next: search.next ?? null, flow: parseFlow(search.flow) },
    });
    if (result.status === "unauthorized") {
      const returnUrl = new URL(AUTH_PATH.BillingComplete, appConfig.urls.auth);
      for (const [key, value] of Object.entries(search)) {
        if (value) returnUrl.searchParams.set(key, value);
      }
      throw redirect({ href: buildLoginUrl({ next: returnUrl.toString() }), replace: true });
    }
    if (result.status === "error") {
      throw new Error("Couldn't load your billing session.");
    }
    return { user: result.user, returnTo: result.returnTo };
  },
  head: () => ({ meta: [{ title: "NovaSafe Pro checkout" }] }),
  component: BillingCompleteRoute,
});

type Stage =
  | { kind: "confirming" }
  | { kind: "success"; subscription: SubscriptionSnapshot }
  | { kind: "unconfirmed"; message: string }
  | { kind: "paywall" }
  | { kind: "failed"; message: string }
  | { kind: "welcome-free" };

function BillingCompleteRoute() {
  const search = Route.useSearch();
  const { user, returnTo } = Route.useLoaderData();
  const flow = parseFlow(search.flow);
  const cycle = parseCycle(search.cycle) ?? undefined;
  const errorCode = parseErrorCode(search.code);
  const isSignup = flow === "signup";
  const fullName = user.name || user.email;

  const [stage, setStage] = useState<Stage>(() => {
    if (search.status === "success" || search.status === "pending") return { kind: "confirming" };
    if (search.status === "error") {
      if (errorCode === "already_purchased") return { kind: "confirming" };
      return { kind: "failed", message: CHECKOUT_ERROR_MESSAGES[errorCode] };
    }
    return { kind: "paywall" };
  });

  const confirm = useCallback(async () => {
    setStage({ kind: "confirming" });
    const result = await confirmWithRetry();
    if (result.status === "active") {
      setStage({ kind: "success", subscription: result.subscription });
      return;
    }
    if (result.status === "pending") {
      setStage({
        kind: "unconfirmed",
        message:
          "Your payment was received and Pro is still being activated. This usually takes a minute.",
      });
      return;
    }
    if (result.status === "unauthorized") {
      window.location.assign(buildLoginUrl({ next: window.location.href }));
      return;
    }
    setStage({
      kind: "unconfirmed",
      message: "We couldn't confirm your subscription yet. Please check again in a moment.",
    });
  }, []);

  const startedRef = useRef(false);
  useEffect(() => {
    if (startedRef.current || stage.kind !== "confirming") return;
    startedRef.current = true;
    void confirm();
  }, [confirm, stage.kind]);

  const successRedirect = (() => {
    if (isSignup) return returnTo;
    const target = new URL(returnTo);
    target.searchParams.set("upgraded", "1");
    return target.toString();
  })();

  const leave = () => {
    if (isSignup) setStage({ kind: "welcome-free" });
    else window.location.assign(returnTo);
  };

  const content = (
    <>
      {stage.kind === "confirming" && (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <p className="text-sm font-medium text-foreground">Confirming your subscription…</p>
        </div>
      )}

      {stage.kind === "success" && (
        <ProSuccessCard
          fullName={fullName}
          subscription={stage.subscription}
          redirectTo={successRedirect}
          ctaLabel={isSignup ? undefined : "Return to billing"}
        />
      )}

      {stage.kind === "unconfirmed" && (
        <>
          <Title eyebrow="Almost there" title="Finishing your upgrade." sub={stage.message} />
          <PrimaryButton type="button" onClick={() => void confirm()}>
            Check again
          </PrimaryButton>
          <GhostButton type="button" onClick={() => window.location.assign(successRedirect)}>
            Continue to NovaSafe <ArrowRight className="h-4 w-4" />
          </GhostButton>
        </>
      )}

      {stage.kind === "failed" && (
        <ProFailureCard
          context={flow}
          message={stage.message}
          onRetry={() => setStage({ kind: "paywall" })}
          onContinueFree={leave}
          continueLabel={isSignup ? undefined : "Return to billing"}
        />
      )}

      {stage.kind === "welcome-free" && (
        <WelcomeCard
          fullName={fullName}
          redirectTo={returnTo}
          headline="Your free vault is live."
          subheadline="You can upgrade to Pro any time from the app — no need to start over."
        />
      )}
    </>
  );

  if (isSignup) {
    return (
      <AuthShell
        kicker={stage.kind === "success" ? "Pro · Active" : "NovaSafe Pro"}
        headline={
          stage.kind === "success"
            ? "Welcome to your Pro vault."
            : "One subscription. Every device. Forever encrypted."
        }
        footer={stage.kind === "paywall" ? null : undefined}
      >
        <Section>
          {stage.kind === "paywall" ? (
            <PaywallCard
              user={user}
              next={returnTo}
              initialCycle={cycle}
              onComplete={leave}
              onSkipToFree={() => undefined}
            />
          ) : (
            content
          )}
        </Section>
      </AuthShell>
    );
  }

  return (
    <CheckoutShell
      backHref={stage.kind === "paywall" ? returnTo : undefined}
      backLabel="Back to billing"
    >
      {stage.kind === "paywall" ? (
        <ProUpgradeCheckout
          user={user}
          next={returnTo}
          initialCycle={cycle}
          onComplete={leave}
          onSkip={leave}
        />
      ) : (
        <div className="max-w-lg mx-auto">
          <Section>{content}</Section>
        </div>
      )}
    </CheckoutShell>
  );
}
