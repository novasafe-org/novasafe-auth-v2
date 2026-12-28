import { appConfig, AUTH_PATH } from "@/config";
import type { PaywallCycle } from "./types";

/**
 * URL contract between the paywall and the `/checkout` page.
 * `/checkout` is a separate document so only it allows Paddle scripts.
 */

export const CHECKOUT_PATH = "/checkout";

export type CheckoutFlow = "signup" | "upgrade";
export type CheckoutResultStatus = "success" | "pending" | "cancelled" | "error";
export type CheckoutErrorCode =
  | "payment_failed"
  | "network"
  | "already_purchased"
  | "configuration"
  | "unknown";

export interface CheckoutContext {
  cycle: PaywallCycle;
  flow: CheckoutFlow;
  next?: string;
}

export const CHECKOUT_ERROR_MESSAGES: Record<CheckoutErrorCode, string> = {
  payment_failed:
    "Checkout couldn't be completed. Please try again. If this keeps happening, contact support.",
  network: "Couldn't reach the payment processor. Check your connection and try again.",
  already_purchased: "You already have an active Pro subscription.",
  configuration: "Pro checkout is temporarily unavailable. Please try again later.",
  unknown: "Something went wrong. Try again.",
};

export function parseCycle(value: string | null | undefined): PaywallCycle | null {
  return value === "monthly" || value === "yearly" ? value : null;
}

export function parseFlow(value: string | null | undefined): CheckoutFlow {
  return value === "signup" ? "signup" : "upgrade";
}

export function parseErrorCode(value: string | null | undefined): CheckoutErrorCode {
  return value && Object.prototype.hasOwnProperty.call(CHECKOUT_ERROR_MESSAGES, value)
    ? (value as CheckoutErrorCode)
    : "unknown";
}

function applyContext(url: URL, context: CheckoutContext): URL {
  url.searchParams.set("cycle", context.cycle);
  url.searchParams.set("flow", context.flow);
  if (context.next) url.searchParams.set("next", context.next);
  return url;
}

export function buildCheckoutUrl(context: CheckoutContext): string {
  return applyContext(new URL(CHECKOUT_PATH, appConfig.urls.auth), context).toString();
}

export function buildCheckoutReturnUrl(
  context: CheckoutContext,
  status: CheckoutResultStatus,
  code?: CheckoutErrorCode,
): string {
  const url = applyContext(new URL(AUTH_PATH.BillingComplete, appConfig.urls.auth), context);
  url.searchParams.set("status", status);
  if (code) url.searchParams.set("code", code);
  return url.toString();
}

/** Full navigation so the checkout document loads with its own CSP. */
export function goToCheckout(context: CheckoutContext): void {
  window.location.assign(buildCheckoutUrl(context));
}
