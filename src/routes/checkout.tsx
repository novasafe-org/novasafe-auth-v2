import { useEffect, useRef, useState } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Loader2, Lock } from "lucide-react";
import { z } from "zod";

import { CheckoutShell } from "@/components/auth/CheckoutShell";
import { GhostButton } from "@/components/auth/primitives";
import { buildLoginUrl, buildProUrl, resolveBillingReturn } from "@/config";
import { loadCheckoutStartSessionAction } from "@/lib/billing";
import { buildCheckoutReturnUrl, parseErrorCode, parseFlow } from "@/lib/billing/checkout-urls";

/** `/checkout` — opens the Paddle checkout for the selected Pro plan. */

const searchSchema = z.object({
  cycle: z.enum(["monthly", "yearly"]).optional().catch(undefined),
  flow: z.enum(["signup", "upgrade"]).optional().catch(undefined),
  next: z.string().url().optional().catch(undefined),
});

export const Route = createFileRoute("/checkout")({
  validateSearch: (search) => searchSchema.parse(search),
  loader: async ({ location }) => {
    const search = searchSchema.parse(location.search);
    const flow = parseFlow(search.flow);
    const next = search.next
      ? resolveBillingReturn(search.next, flow === "signup" ? "/" : undefined)
      : undefined;
    const { cycle } = search;
    if (!cycle) throw redirect({ href: buildProUrl({ next }), replace: true });

    const context = { cycle, flow, next };
    const session = await loadCheckoutStartSessionAction();
    if (session.status === "unauthorized") {
      throw redirect({ href: buildLoginUrl({ next: buildProUrl({ next }) }), replace: true });
    }
    if (session.status === "error") {
      throw redirect({ href: buildCheckoutReturnUrl(context, "error", "network"), replace: true });
    }
    if (session.status === "already-pro") {
      throw redirect({ href: buildCheckoutReturnUrl(context, "success"), replace: true });
    }
    return { ...context, user: session.user };
  },
  head: () => ({
    meta: [{ title: "Checkout — NovaSafe Pro" }, { name: "robots", content: "noindex" }],
  }),
  component: CheckoutRoute,
});

function CheckoutRoute() {
  const { user, cycle, flow, next } = Route.useLoaderData();
  const [finishing, setFinishing] = useState(false);
  const startedRef = useRef(false);
  const cancelUrl = buildCheckoutReturnUrl({ cycle, flow, next }, "cancelled");

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    const context = { cycle, flow, next };

    void (async () => {
      const outcome = await import("@/lib/billing/client")
        .then(({ billingClient }) =>
          billingClient.purchase({ appUserId: user.id, customerEmail: user.email, cycle }),
        )
        .catch((err: unknown) => {
          console.error("[billing] checkout failed to start", err);
          return { status: "error" as const, code: "network" };
        });
      setFinishing(true);
      if (outcome.status === "completed") {
        window.location.replace(buildCheckoutReturnUrl(context, "success"));
      } else if (outcome.status === "pending") {
        window.location.replace(buildCheckoutReturnUrl(context, "pending"));
      } else if (outcome.status === "cancelled") {
        window.location.replace(buildCheckoutReturnUrl(context, "cancelled"));
      } else {
        window.location.replace(
          buildCheckoutReturnUrl(context, "error", parseErrorCode(outcome.code)),
        );
      }
    })();
  }, [user.id, user.email, cycle, flow, next]);

  return (
    <CheckoutShell backHref={cancelUrl} backLabel="Back to plans">
      <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-sm space-y-5">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold tracking-tight">
            {finishing ? "Finishing up…" : "Opening secure checkout…"}
          </h1>
          <p className="text-sm text-muted-foreground">
            NovaSafe Pro · {cycle === "yearly" ? "Yearly" : "Monthly"} for {user.email}
          </p>
        </div>
        {!finishing ? (
          <GhostButton type="button" onClick={() => window.location.replace(cancelUrl)}>
            Cancel
          </GhostButton>
        ) : null}
        <p className="inline-flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
          <Lock className="h-3 w-3" /> Paddle.com is the Merchant of Record · Powered by RevenueCat
        </p>
      </div>
    </CheckoutShell>
  );
}
