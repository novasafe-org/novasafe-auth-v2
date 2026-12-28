import { useCallback, useEffect, useState } from "react";

import {
  confirmProEntitlementAction,
  type ConfirmEntitlementResult,
  type PaywallCycle,
  type PaywallOfferings,
  type PaywallPlan,
  type SubscriptionSnapshot,
} from "@/lib/billing";
import { goToCheckout, type CheckoutFlow } from "@/lib/billing/checkout-urls";

export type ProCheckoutOutcome =
  | { status: "active"; subscription: SubscriptionSnapshot }
  | { status: "skipped"; reason: "user-chose-free" | "configuration-missing" }
  | { status: "failed"; message: string };

export interface ProCheckoutOptions {
  flow: CheckoutFlow;
  next?: string;
  initialCycle?: PaywallCycle;
}

type Stage =
  | { kind: "loading" }
  | { kind: "ready"; offerings: PaywallOfferings; cycle: PaywallCycle }
  | { kind: "purchasing"; offerings: PaywallOfferings; cycle: PaywallCycle }
  | { kind: "configuration-missing" }
  | { kind: "fatal"; message: string };

export function useProCheckout(user: { id: string; email: string }, options: ProCheckoutOptions) {
  const { flow, next, initialCycle } = options;
  const [stage, setStage] = useState<Stage>({ kind: "loading" });
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { billingClient } = await import("@/lib/billing/client");
        if (cancelled) return;
        if (!billingClient.isEnabled()) {
          setStage({ kind: "configuration-missing" });
          return;
        }
        const offerings = await billingClient.loadOfferings(user.id);
        if (cancelled) return;
        const preferred = initialCycle ?? "yearly";
        const cycle: PaywallCycle = pickPlan(offerings, preferred)
          ? preferred
          : preferred === "yearly"
            ? "monthly"
            : "yearly";
        setStage({ kind: "ready", offerings, cycle });
      } catch (err) {
        if (cancelled) return;
        console.error("[useProCheckout] failed to load offerings", err);
        setStage({
          kind: "fatal",
          message:
            "We couldn't load Pro plans right now. You can continue with the free plan and upgrade later.",
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user.id, initialCycle, attempt]);

  // Returning with the browser back button restores this page from bfcache.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setStage((prev) => (prev.kind === "purchasing" ? { ...prev, kind: "ready" } : prev));
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const setCycle = useCallback((cycle: PaywallCycle) => {
    setStage((prev) => (prev.kind === "ready" ? { ...prev, cycle } : prev));
  }, []);

  const reload = useCallback(() => {
    setError(null);
    setStage({ kind: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  const startPurchase = useCallback(() => {
    if (stage.kind !== "ready") return;
    const { offerings, cycle } = stage;
    if (!pickPlan(offerings, cycle)) {
      setError(`No ${cycle} plan is available right now.`);
      return;
    }
    setError(null);
    setStage({ kind: "purchasing", offerings, cycle });
    goToCheckout({ cycle, flow, next });
  }, [stage, flow, next]);

  const cycle = "cycle" in stage ? stage.cycle : (initialCycle ?? "yearly");
  const offerings = "offerings" in stage ? stage.offerings : null;
  const plan = offerings ? pickPlan(offerings, cycle) : null;
  const purchasing = stage.kind === "purchasing";
  const isReady = stage.kind === "ready" || purchasing;

  return {
    stage,
    cycle,
    offerings,
    plan,
    error,
    purchasing,
    isReady,
    setCycle,
    startPurchase,
    reload,
  };
}

export function pickPlan(offerings: PaywallOfferings, cycle: PaywallCycle): PaywallPlan | null {
  return cycle === "yearly" ? offerings.yearly : offerings.monthly;
}

export function computeYearlySavingsPercent(
  monthly: PaywallPlan | null,
  yearly: PaywallPlan | null,
): number | null {
  if (!monthly?.amountMicros || !yearly?.amountMicros) return null;
  const monthlyAnnual = monthly.amountMicros * 12;
  if (monthlyAnnual <= yearly.amountMicros) return null;
  return Math.round((1 - yearly.amountMicros / monthlyAnnual) * 100);
}

/**
 * The RevenueCat webhook usually fires within a few seconds of a successful
 * Paddle charge. Retry the entitlement sync with a small back-off.
 */
export async function confirmWithRetry(
  attempts = 5,
  delayMs = 1000,
): Promise<ConfirmEntitlementResult> {
  let last: ConfirmEntitlementResult | null = null;
  for (let i = 0; i < attempts; i++) {
    try {
      last = await confirmProEntitlementAction();
    } catch {
      last = { status: "error", message: "Couldn't confirm your subscription." };
    }
    if (last.status === "active" || last.status === "unauthorized") return last;
    if (i < attempts - 1) await new Promise((res) => setTimeout(res, delayMs * (i + 1)));
  }
  return last ?? { status: "error", message: "Couldn't confirm payment." };
}
