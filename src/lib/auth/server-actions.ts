import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import {
  ApiError,
  authApi,
  settingsApi,
  subscriptionsApi,
  type AuthUser,
  type LoginResponse,
  type PendingDeviceConsent,
} from "@/lib/api";
import { buildAppUrl, resolvePostAuthRedirect } from "@/config";
import { parseActionInput } from "./action-errors";
import {
  GOOGLE_LOGIN_ACCOUNT_NOT_READY_MESSAGE,
  GOOGLE_LOGIN_NO_ACCOUNT_MESSAGE,
  mapGoogleApiError,
  messageForGoogleOtpRequired,
} from "./google-login-messages";
import {
  clearAllPendingApprovalCookies,
  clearPendingApprovalMeta,
  clearSessionCookie,
  promotePendingSessionCookie,
  readPendingApprovalMeta,
  readPendingSessionToken,
  readSessionToken,
  writePendingApprovalMeta,
  writePendingSessionCookie,
  writeSessionCookie,
} from "./session.server";

/**
 * Server functions that bridge the auth UI to the NovaSafe Core backend.
 *
 * They run server-side (TanStack Start RPC) and own the HttpOnly session
 * cookie — the browser never sees the bearer token directly.
 *
 * Every action returns a discriminated union so the calling component can
 * branch precisely without parsing strings.
 */

/* ------------------------------------------------------------------------- */
/* Result types                                                              */
/* ------------------------------------------------------------------------- */

export type DeviceApprovalPending = {
  alertId: string;
  deviceKey: string;
  deviceName: string;
  platform: string;
  fallback?: "otp" | null;
  otpDestinationHint?: string | null;
};

export type LoginResult =
  | {
      status: "ok";
      user: AuthUser;
      redirectTo: string;
    }
  | {
      status: "device-approval-required";
      user: AuthUser;
      consent: DeviceApprovalPending;
      redirectTo: string;
    }
  | {
      status: "two-factor-required";
      email: string;
      message: string;
    }
  | {
      status: "subscription-blocked";
      message: string;
      entitlement?: string;
    }
  | {
      status: "error";
      message: string;
      code?: string;
      httpStatus?: number;
    };

export type LogoutResult = { status: "ok" } | { status: "error"; message: string };
export type GoogleLoginResult =
  | {
      status: "ok";
      user: AuthUser;
      redirectTo: string;
    }
  | {
      status: "device-approval-required";
      user: AuthUser;
      consent: DeviceApprovalPending;
      redirectTo: string;
    }
  | {
      status: "otp-required";
      message: string;
      provider?: "google" | "apple" | string;
      intent?: string;
    }
  | {
      status: "error";
      message: string;
      code?: string;
      httpStatus?: number;
    };

export type DeviceApprovalPollResult =
  | { status: "pending" }
  | { status: "confirmed"; redirectTo: string }
  | { status: "rejected" }
  | { status: "error"; message: string };

export type DeviceApprovalOtpResult =
  | { status: "ok"; message?: string; destinationHint?: string }
  | { status: "confirmed"; redirectTo: string }
  | { status: "error"; message: string };

export type DeviceApprovalCancelResult = { status: "ok" } | { status: "error"; message: string };

export type RestorePendingDeviceApprovalResult =
  | { status: "none" }
  | {
      status: "waiting";
      consent: DeviceApprovalPending;
      redirectTo: string;
    }
  | { status: "confirmed"; redirectTo: string }
  | { status: "rejected" };

function toDeviceApprovalPending(consent: PendingDeviceConsent): DeviceApprovalPending {
  return {
    alertId: consent.alertId,
    deviceKey: consent.deviceKey,
    deviceName: consent.deviceName,
    platform: consent.platform,
    fallback: consent.fallback ?? null,
    otpDestinationHint: consent.otpDestinationHint ?? null,
  };
}

/**
 * Shared post-login cookie policy: hold on auth until trusted-device approval
 * when `pendingDeviceConsent` is present; otherwise set the session cookie.
 */
function finalizeAuthenticatedLogin(
  response: LoginResponse,
  next: string | null | undefined,
): Extract<LoginResult, { status: "ok" | "device-approval-required" | "error" }> {
  const token = response.accessToken ?? response.token;
  if (!token || !response.user) {
    return {
      status: "error",
      message: response.message ?? "Login failed. Please try again.",
      code: response.code,
    };
  }

  const redirectTo = resolvePostAuthRedirect(next ?? null);
  const pending = response.pendingDeviceConsent;
  if (pending?.alertId) {
    // Do not grant dashboard access until mobile approves.
    clearSessionCookie();
    writePendingSessionCookie(token);
    const consent = toDeviceApprovalPending(pending);
    writePendingApprovalMeta({
      alertId: consent.alertId,
      deviceKey: consent.deviceKey,
      deviceName: consent.deviceName,
      platform: consent.platform,
      fallback: consent.fallback ?? null,
      otpDestinationHint: consent.otpDestinationHint ?? null,
      redirectTo,
    });
    return {
      status: "device-approval-required",
      user: response.user,
      consent,
      redirectTo,
    };
  }

  clearAllPendingApprovalCookies();
  writeSessionCookie(token);
  return {
    status: "ok",
    user: response.user,
    redirectTo,
  };
}

/* ------------------------------------------------------------------------- */
/* Validation                                                                */
/* ------------------------------------------------------------------------- */

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
  next: z.string().url().optional().nullable(),
});

const googleLoginSchema = z.object({
  idToken: z.string().min(1, "Google ID token is required"),
  next: z.string().url().optional().nullable(),
});

const verifyTwoFactorSchema = z.object({
  email: z.string().trim().email(),
  code: z
    .string()
    .trim()
    .regex(/^\d{4,8}$/, "Enter the 6-digit code"),
  next: z.string().url().optional().nullable(),
});

/* ------------------------------------------------------------------------- */
/* Helpers                                                                   */
/* ------------------------------------------------------------------------- */

function toApiErrorResult(err: unknown): LoginResult {
  if (err instanceof ApiError) {
    if (err.code === "NOVASAFE_SUBSCRIPTION_REQUIRED") {
      const body = (err.body && typeof err.body === "object" ? err.body : null) as {
        entitlement?: string;
      } | null;
      return {
        status: "subscription-blocked",
        message: err.message,
        entitlement: body?.entitlement,
      };
    }
    return {
      status: "error",
      message: err.message,
      code: err.code,
      httpStatus: err.status,
    };
  }
  console.error("[loginAction] unexpected error", err);
  return {
    status: "error",
    message: "Something went wrong. Try again in a moment.",
  };
}

/* ------------------------------------------------------------------------- */
/* Server functions                                                          */
/* ------------------------------------------------------------------------- */

/**
 * Email + password login.
 *
 * On success, sets the HttpOnly session cookie and returns the post-auth
 * redirect URL (cross-subdomain to the app).
 */
export const loginAction = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => parseActionInput(loginSchema, input))
  .handler(async ({ data }): Promise<LoginResult> => {
    try {
      const response = await authApi.login({
        email: data.email,
        password: data.password,
      });

      if (response.requiresTwoFactor) {
        return {
          status: "two-factor-required",
          email: data.email,
          message: response.message ?? "We sent a verification code to your email.",
        };
      }

      return finalizeAuthenticatedLogin(response, data.next);
    } catch (err) {
      return toApiErrorResult(err);
    }
  });

/**
 * Verify the 6-digit two-factor code returned after `loginAction` reports
 * `two-factor-required`. Sets the session cookie on success.
 */
export const verifyTwoFactorAction = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => parseActionInput(verifyTwoFactorSchema, input))
  .handler(async ({ data }): Promise<LoginResult> => {
    try {
      const response = await authApi.verifyTwoFactor({
        email: data.email,
        code: data.code,
      });

      return finalizeAuthenticatedLogin(response, data.next);
    } catch (err) {
      return toApiErrorResult(err);
    }
  });

/**
 * Google OAuth sign-in for web.
 *
 * Browser obtains the Google ID token via GIS, server exchanges it with the
 * core backend, then writes our HttpOnly session cookie (same as email login).
 */
export const googleLoginAction = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => parseActionInput(googleLoginSchema, input))
  .handler(async ({ data }): Promise<GoogleLoginResult> => {
    try {
      const response = await authApi.loginWithGoogle({
        idToken: data.idToken,
        flow: "login",
      });

      if (response.requiresOtpVerification || response.pendingOtpProvider) {
        return {
          status: "otp-required",
          message: messageForGoogleOtpRequired(response.oauthIntent, response.message),
          provider: response.authProvider,
          intent: response.oauthIntent,
        };
      }

      const finalized = finalizeAuthenticatedLogin(response, data.next);
      if (finalized.status === "error") {
        return {
          status: "error",
          message: finalized.message,
          code: finalized.code,
        };
      }
      return finalized;
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "NO_ACCOUNT") {
          return {
            status: "error",
            message: err.message || GOOGLE_LOGIN_NO_ACCOUNT_MESSAGE,
            code: err.code,
            httpStatus: err.status,
          };
        }
        if (err.code === "ACCOUNT_NOT_VERIFIED") {
          return {
            status: "error",
            message: err.message || GOOGLE_LOGIN_ACCOUNT_NOT_READY_MESSAGE,
            code: err.code,
            httpStatus: err.status,
          };
        }
        const mapped = mapGoogleApiError(err);
        return {
          status: "error",
          message: mapped ?? err.message,
          code: err.code,
          httpStatus: err.status,
        };
      }
      console.error("[googleLoginAction] unexpected error", err);
      return {
        status: "error",
        message: "Google sign-in failed. Please try again in a moment.",
      };
    }
  });

/**
 * Used by guest-only auth routes. If a valid session cookie exists, return
 * where the browser should go instead of showing login/signup again.
 */
export const redirectIfAuthenticatedAction = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        next: z.string().url().optional().nullable(),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data }): Promise<{ redirectTo: string | null }> => {
    // Pending device-approval cookies must not skip the waiting UI.
    const pending = readPendingSessionToken();
    if (pending && !readSessionToken()) {
      return { redirectTo: null };
    }

    const token = readSessionToken();
    if (!token) return { redirectTo: null };

    try {
      const response = await authApi.validateSession(token);
      if (
        response.success &&
        response.user &&
        !response.pendingOtpProvider &&
        !response.pendingNovaSafeEmailVerification
      ) {
        if (data.next) {
          return { redirectTo: resolvePostAuthRedirect(data.next) };
        }
        return { redirectTo: buildAppUrl({ path: "/vault" }) };
      }
      // Stale / incomplete session — drop cookie so guest login can proceed.
      clearSessionCookie();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearSessionCookie();
      }
      /* treat as guest */
    }

    return { redirectTo: null };
  });

/**
 * Best-effort logout: tells the backend to revoke the session, then clears
 * the cookie regardless of the API response.
 */
export const logoutAction = createServerFn({ method: "POST" }).handler(
  async (): Promise<LogoutResult> => {
    const token = readSessionToken() ?? readPendingSessionToken();
    try {
      if (token) {
        await authApi.logout(token).catch(() => undefined);
      }
      return { status: "ok" };
    } finally {
      clearSessionCookie();
      clearAllPendingApprovalCookies();
    }
  },
);

const deviceApprovalPollSchema = z.object({
  alertId: z.string().min(1),
  next: z.string().url().optional().nullable(),
});

/**
 * Poll pending-device-login status while the user waits on auth.novasafe.io.
 * On confirm, promotes the pending cookie to the real session cookie.
 */
export const pollDeviceApprovalAction = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => parseActionInput(deviceApprovalPollSchema, input))
  .handler(async ({ data }): Promise<DeviceApprovalPollResult> => {
    const token = readPendingSessionToken() ?? readSessionToken();
    if (!token) {
      return {
        status: "error",
        message: "Approval session expired. Please sign in again.",
      };
    }

    try {
      const response = await settingsApi.getDeviceLoginAlertStatus(data.alertId, token);
      const status = String(response.status || "pending").toLowerCase();

      // Only promote after an explicit confirm (It’s me / OTP). Never treat
      // unknown / empty status as approved — that bypassed the login hold.
      if (status === "confirmed" || status === "approved") {
        const meta = readPendingApprovalMeta();
        const redirectTo =
          resolvePostAuthRedirect(data.next ?? null) ||
          meta?.redirectTo ||
          buildAppUrl({ path: "/vault" });
        const promoted = promotePendingSessionCookie();
        if (!promoted) {
          // Pending cookie already cleared / promoted — still finish login if we have a token.
          writeSessionCookie(token);
          clearAllPendingApprovalCookies();
        }
        return { status: "confirmed", redirectTo };
      }

      if (status === "rejected" || status === "denied") {
        try {
          await authApi.logout(token).catch(() => undefined);
        } finally {
          clearAllPendingApprovalCookies();
          clearSessionCookie();
        }
        return { status: "rejected" };
      }

      return { status: "pending" };
    } catch (err) {
      if (err instanceof ApiError) {
        return {
          status: "error",
          message: err.message || "Could not check approval status.",
        };
      }
      return {
        status: "error",
        message: "Could not check approval status. Try again in a moment.",
      };
    }
  });

const deviceApprovalOtpSchema = z.object({
  alertId: z.string().min(1),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code"),
  next: z.string().url().optional().nullable(),
});

/** Device B: approve waiting login with email OTP when no live mobile approver. */
export const verifyDeviceApprovalOtpAction = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => parseActionInput(deviceApprovalOtpSchema, input))
  .handler(async ({ data }): Promise<DeviceApprovalOtpResult> => {
    const token = readPendingSessionToken() ?? readSessionToken();
    if (!token) {
      return { status: "error", message: "Approval session expired. Please sign in again." };
    }
    try {
      const response = await settingsApi.verifyDeviceLoginOtp(data.alertId, data.code, token);
      const status = String(response.status || "").toLowerCase();
      if (response.success && (status === "confirmed" || status === "approved" || !status)) {
        const meta = readPendingApprovalMeta();
        const redirectTo =
          resolvePostAuthRedirect(data.next ?? null) ||
          meta?.redirectTo ||
          buildAppUrl({ path: "/vault" });
        const promoted = promotePendingSessionCookie();
        if (!promoted) {
          writeSessionCookie(token);
          clearAllPendingApprovalCookies();
        }
        return { status: "confirmed", redirectTo };
      }
      return {
        status: "error",
        message: response.message ?? "Could not verify the code. Try again.",
      };
    } catch (err) {
      if (err instanceof ApiError) {
        return { status: "error", message: err.message || "Could not verify the code." };
      }
      return { status: "error", message: "Could not verify the code. Try again in a moment." };
    }
  });

export const resendDeviceApprovalOtpAction = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    parseActionInput(z.object({ alertId: z.string().min(1) }), input),
  )
  .handler(async ({ data }): Promise<DeviceApprovalOtpResult> => {
    const token = readPendingSessionToken() ?? readSessionToken();
    if (!token) {
      return { status: "error", message: "Approval session expired. Please sign in again." };
    }
    try {
      const response = await settingsApi.requestDeviceLoginOtp(data.alertId, token);
      if (!response.success) {
        return {
          status: "error",
          message: response.message ?? "Could not resend the code.",
        };
      }
      return {
        status: "ok",
        message: response.message ?? "Code sent.",
        destinationHint: response.destinationHint,
      };
    } catch (err) {
      if (err instanceof ApiError) {
        return { status: "error", message: err.message || "Could not resend the code." };
      }
      return { status: "error", message: "Could not resend the code. Try again in a moment." };
    }
  });

/** Cancel waiting for mobile approval and revoke the pending session. */
export const cancelDeviceApprovalAction = createServerFn({ method: "POST" }).handler(
  async (): Promise<DeviceApprovalCancelResult> => {
    const token = readPendingSessionToken();
    try {
      if (token) {
        await authApi.logout(token).catch(() => undefined);
      }
      return { status: "ok" };
    } finally {
      clearAllPendingApprovalCookies();
      clearSessionCookie();
    }
  },
);

/* ------------------------------------------------------------------------- */
/* Web QR / app-code login                                                   */
/* ------------------------------------------------------------------------- */

export type StartQrLoginResult =
  | {
      status: "ok";
      challengeId: string;
      secret: string;
      qrPayload: string;
      expiresInSeconds: number;
    }
  | { status: "error"; message: string; code?: string };

export type PollQrLoginResult =
  | { status: "pending" }
  | { status: "ok"; redirectTo: string }
  | { status: "expired"; message: string }
  | { status: "rejected"; message: string }
  | { status: "error"; message: string };

export type StartAppCodeLoginResult =
  | {
      status: "ok";
      challengeId: string;
      secret: string;
      expiresInSeconds: number;
      message?: string;
    }
  | { status: "error"; message: string; code?: string };

const pollQrSchema = z.object({
  challengeId: z.string().min(1),
  secret: z.string().min(1),
  next: z.string().url().optional().nullable(),
});

const startAppCodeSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

const verifyAppCodeSchema = z.object({
  challengeId: z.string().min(1),
  secret: z.string().min(1),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code from your phone"),
  next: z.string().url().optional().nullable(),
});

/** Browser: create a QR challenge (no email/password). */
export const startQrLoginAction = createServerFn({ method: "POST" }).handler(
  async (): Promise<StartQrLoginResult> => {
    try {
      const response = await authApi.startWebQrLogin();
      if (!response.success || !response.challengeId || !response.secret || !response.qrPayload) {
        return {
          status: "error",
          message: response.message ?? "Could not start QR sign-in. Try again.",
        };
      }
      return {
        status: "ok",
        challengeId: response.challengeId,
        secret: response.secret,
        qrPayload: response.qrPayload,
        expiresInSeconds: response.expiresInSeconds ?? 300,
      };
    } catch (err) {
      if (err instanceof ApiError) {
        return { status: "error", message: err.message, code: err.code };
      }
      return { status: "error", message: "Could not start QR sign-in. Try again in a moment." };
    }
  },
);

/**
 * Browser: poll until the phone claims the QR, then set the session cookie.
 * QR login never requires It’s me confirmation.
 */
export const pollQrLoginAction = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => parseActionInput(pollQrSchema, input))
  .handler(async ({ data }): Promise<PollQrLoginResult> => {
    try {
      const response = await authApi.pollWebQrLogin(data.challengeId, data.secret);
      const status = String(response.status || "").toLowerCase();

      if (status === "pending") {
        return { status: "pending" };
      }

      if (status === "expired") {
        return {
          status: "expired",
          message: response.message ?? "This QR code expired. Start again.",
        };
      }

      if (status === "rejected") {
        return {
          status: "rejected",
          message: response.message ?? "That sign-in was blocked on your phone.",
        };
      }

      if (status === "ready") {
        const token = response.accessToken ?? response.token;
        if (!token) {
          return { status: "error", message: "Sign-in succeeded but no session was returned. Try again." };
        }

        clearAllPendingApprovalCookies();
        writeSessionCookie(token);
        return {
          status: "ok",
          redirectTo: resolvePostAuthRedirect(data.next ?? null),
        };
      }

      if (status === "completed") {
        return {
          status: "error",
          message: response.message ?? "This QR sign-in was already used. Start again.",
        };
      }

      return {
        status: "error",
        message: response.message ?? "Could not check QR status. Try again.",
      };
    } catch (err) {
      if (err instanceof ApiError) {
        return { status: "error", message: err.message || "Could not check QR status." };
      }
      return { status: "error", message: "Could not check QR status. Try again in a moment." };
    }
  });

/** Browser: email-first app-code challenge. */
export const startAppCodeLoginAction = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => parseActionInput(startAppCodeSchema, input))
  .handler(async ({ data }): Promise<StartAppCodeLoginResult> => {
    try {
      const response = await authApi.startWebAppCodeLogin({ email: data.email });
      if (!response.success || !response.challengeId || !response.secret) {
        return {
          status: "error",
          message: response.message ?? "Could not start app-code sign-in. Try again.",
        };
      }
      return {
        status: "ok",
        challengeId: response.challengeId,
        secret: response.secret,
        expiresInSeconds: response.expiresInSeconds ?? 60,
        message: response.message,
      };
    } catch (err) {
      if (err instanceof ApiError) {
        return { status: "error", message: err.message, code: err.code };
      }
      return {
        status: "error",
        message: "Could not start app-code sign-in. Try again in a moment.",
      };
    }
  });

/** Browser: verify 6-digit code from the phone and establish a session. */
export const verifyAppCodeLoginAction = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => parseActionInput(verifyAppCodeSchema, input))
  .handler(async ({ data }): Promise<LoginResult> => {
    try {
      const response = await authApi.verifyWebAppCodeLogin({
        challengeId: data.challengeId,
        secret: data.secret,
        code: data.code,
      });
      return finalizeAuthenticatedLogin(response, data.next);
    } catch (err) {
      return toApiErrorResult(err);
    }
  });

/**
 * After a remount or confirm→app→login bounce, restore the waiting UI from
 * the pending-session + approval-meta cookies (or finish promote if already confirmed).
 */
export const restorePendingDeviceApprovalAction = createServerFn({ method: "POST" }).handler(
  async (): Promise<RestorePendingDeviceApprovalResult> => {
    const token = readPendingSessionToken();
    const meta = readPendingApprovalMeta();

    if (!token || !meta?.alertId) {
      if (!token) clearPendingApprovalMeta();
      return { status: "none" };
    }

    try {
      const response = await settingsApi.getDeviceLoginAlertStatus(meta.alertId, token);
      const status = String(response.status || "pending").toLowerCase();

      if (status === "confirmed") {
        const promoted = promotePendingSessionCookie();
        if (!promoted) {
          clearAllPendingApprovalCookies();
          return { status: "none" };
        }
        return {
          status: "confirmed",
          redirectTo: meta.redirectTo || buildAppUrl({ path: "/vault" }),
        };
      }

      if (status === "rejected") {
        try {
          await authApi.logout(token).catch(() => undefined);
        } finally {
          clearAllPendingApprovalCookies();
          clearSessionCookie();
        }
        return { status: "rejected" };
      }

      return {
        status: "waiting",
        consent: {
          alertId: meta.alertId,
          deviceKey: meta.deviceKey,
          deviceName: meta.deviceName,
          platform: meta.platform,
          fallback: (meta.fallback as "otp" | null | undefined) ?? null,
          otpDestinationHint: meta.otpDestinationHint ?? null,
        },
        redirectTo: meta.redirectTo,
      };
    } catch {
      // Keep cookies — transient errors should not drop the hold.
      return {
        status: "waiting",
        consent: {
          alertId: meta.alertId,
          deviceKey: meta.deviceKey,
          deviceName: meta.deviceName,
          platform: meta.platform,
          fallback: (meta.fallback as "otp" | null | undefined) ?? null,
          otpDestinationHint: meta.otpDestinationHint ?? null,
        },
        redirectTo: meta.redirectTo,
      };
    }
  },
);

export type LoadUpgradeSessionResult =
  | { status: "ready"; user: AuthUser; returnTo: string }
  | { status: "already-pro"; redirectTo: string }
  | { status: "unauthorized" };

export type LoadManageBillingSessionResult =
  | { status: "ready"; user: AuthUser; returnTo: string }
  | { status: "no-subscription"; redirectTo: string }
  | { status: "unauthorized" };

/**
 * Gate for `/upgrade`. Requires a valid session and skips the paywall when
 * the user already has an active Pro subscription.
 */
export const loadUpgradeSessionAction = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        next: z.string().url().optional().nullable(),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data }): Promise<LoadUpgradeSessionResult> => {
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

      const state = await subscriptionsApi.getState(token, { forceRefresh: true });
      if (state.data.isPro && state.data.isActive) {
        return {
          status: "already-pro",
          redirectTo: resolvePostAuthRedirect(data.next) || buildAppUrl({ path: "/account/billing" }),
        };
      }

      return {
        status: "ready",
        user: session.user,
        returnTo: resolvePostAuthRedirect(data.next) || buildAppUrl({ path: "/account/billing" }),
      };
    } catch {
      return { status: "unauthorized" };
    }
  });

/**
 * Gate for `/billing/manage`. Requires a session and a subscription history
 * (active Pro, cancelled-but-active, or prior purchases).
 */
export const loadManageBillingSessionAction = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        next: z.string().url().optional().nullable(),
      })
      .parse(input ?? {}),
  )
  .handler(async ({ data }): Promise<LoadManageBillingSessionResult> => {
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

      const membership = await subscriptionsApi.getMembership(token);
      const sub = membership.data.subscription;
      const hasPurchases = (membership.data.purchases?.length ?? 0) > 0;
      const hasProAccess =
        sub.isPro ||
        sub.inGracePeriod ||
        sub.subscriptionStatus === "cancelled" ||
        sub.subscriptionStatus === "billing_issue" ||
        sub.subscriptionStatus === "grace_period";
      const returnTo =
        resolvePostAuthRedirect(data.next) || buildAppUrl({ path: "/account/billing" });

      if (!hasProAccess && !hasPurchases) {
        return { status: "no-subscription", redirectTo: returnTo };
      }

      return { status: "ready", user: session.user, returnTo };
    } catch {
      return { status: "unauthorized" };
    }
  });
