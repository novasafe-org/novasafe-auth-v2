import { ApiError, authApi, subscriptionsApi, type AuthUser } from "@/lib/api";
import { readSessionToken } from "@/lib/auth/session.server";

export type CheckoutSession =
  | { status: "ready"; user: AuthUser; token: string }
  | { status: "unauthorized" }
  | { status: "error" };

/** Validate the session cookie for billing screens. */
export async function loadCheckoutSession(): Promise<CheckoutSession> {
  const token = readSessionToken();
  if (!token) return { status: "unauthorized" };
  try {
    const session = await authApi.validateSession(token);
    if (
      !session.success ||
      !session.user ||
      session.pendingOtpProvider ||
      session.pendingNovaSafeEmailVerification
    ) {
      return { status: "unauthorized" };
    }
    return { status: "ready", user: session.user, token };
  } catch (err) {
    if (
      err instanceof ApiError &&
      (err.status === 401 || err.status === 403 || err.status === 404)
    ) {
      return { status: "unauthorized" };
    }
    console.error("[billing] checkout session lookup failed", err);
    return { status: "error" };
  }
}

export async function hasActivePro(token: string): Promise<boolean> {
  const state = await subscriptionsApi.getState(token, { forceRefresh: true });
  return Boolean(state.data.isPro && state.data.isActive);
}
