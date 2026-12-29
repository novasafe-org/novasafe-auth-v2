import { appConfig } from "./app.config";
import { AUTH_PATH, authConfig, type AuthPath } from "./auth.config";
import { extensionPairingLog } from "@/lib/auth/extension-pairing.constants";

/**
 * URL builders for cross-subdomain navigation.
 *
 * Centralising these keeps redirects environment-aware: localhost dev,
 * staging, and production all flow through the same code paths and only
 * differ in the underlying `appConfig.urls.*` values.
 */

export interface BuildOptions {
  /**
   * Optional path segment appended to the destination origin
   * (must start with `/`, e.g. "/account/billing").
   */
  path?: string;
  /** Optional `next=<url>` parameter. */
  next?: string;
  /** Optional analytics ref. */
  ref?: string;
  /** Extra query-string parameters. Empty values are skipped. */
  query?: Record<string, string | undefined | null>;
}

function applyOptions(url: URL, options?: BuildOptions): URL {
  if (options?.path) {
    const trimmed = options.path.startsWith("/") ? options.path : `/${options.path}`;
    url.pathname = trimmed;
  }
  if (options?.next) url.searchParams.set(authConfig.nextQueryKey, options.next);
  if (options?.ref) url.searchParams.set(authConfig.refQueryKey, options.ref);
  if (options?.query) {
    for (const [key, value] of Object.entries(options.query)) {
      if (value == null || value === "") continue;
      url.searchParams.set(key, value);
    }
  }
  return url;
}

function buildAuthUrlAt(path: AuthPath, options?: Omit<BuildOptions, "path">): string {
  const url = new URL(path, appConfig.urls.auth);
  applyOptions(url, options);
  return url.toString();
}

/**
 * Public sign-in entry. The standalone start.novasafe.io sign-in page is
 * paused; visitors are sent to the novasafe.io sign-in modal.
 */
export function buildLoginUrl(options?: Omit<BuildOptions, "path">): string {
  const url = new URL(appConfig.urls.landing);
  url.searchParams.set("signin", "1");
  if (options?.next) url.searchParams.set(authConfig.nextQueryKey, options.next);
  if (options?.ref) url.searchParams.set(authConfig.refQueryKey, options.ref);
  if (options?.query) {
    for (const [key, value] of Object.entries(options.query)) {
      if (value == null || value === "" || key === "signin" || key === "embed") continue;
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

/** Login form reused by the landing modal. Not linked from public pages. */
export function buildLoginEmbedUrl(options?: Omit<BuildOptions, "path">): string {
  return buildAuthUrlAt(AUTH_PATH.Login, {
    ...options,
    query: { ...options?.query, embed: "1" },
  });
}

/** Free signup screen on this auth project. */
export function buildSignupUrl(options?: Omit<BuildOptions, "path">): string {
  return buildAuthUrlAt(AUTH_PATH.Signup, options);
}

/** Pro signup screen (post-OTP paywall) on this auth project. */
export function buildSignupProUrl(options?: Omit<BuildOptions, "path">): string {
  return buildAuthUrlAt(AUTH_PATH.SignupPro, options);
}

/** Authenticated Pro checkout (existing users upgrading from the app). */
export function buildProUrl(options?: Omit<BuildOptions, "path">): string {
  return buildAuthUrlAt(AUTH_PATH.Pro, options);
}

/** @deprecated Use `buildProUrl` — kept for call-site compatibility. */
export function buildUpgradeUrl(options?: Omit<BuildOptions, "path">): string {
  return buildProUrl(options);
}

/** RevenueCat customer portal for subscription management (authenticated). */
export function buildManageBillingUrl(options?: Omit<BuildOptions, "path">): string {
  return buildAuthUrlAt(AUTH_PATH.BillingManage, options);
}

/** Build an absolute URL pointing at the authenticated app project. */
export function buildAppUrl(options?: BuildOptions): string {
  const url = new URL(appConfig.urls.app);
  applyOptions(url, options);
  return url.toString();
}

/** Build an absolute URL pointing at the public marketing site. */
export function buildLandingUrl(options?: BuildOptions): string {
  const url = new URL(appConfig.urls.landing);
  applyOptions(url, options);
  return url.toString();
}

const BILLING_RETURN_PATHS: ReadonlySet<string> = new Set([
  AUTH_PATH.Pro,
  AUTH_PATH.Upgrade,
  AUTH_PATH.BillingManage,
  AUTH_PATH.BillingComplete,
]);

/**
 * Resolve where a billing screen returns to. Only app URLs are accepted so a
 * billing screen can never loop back into another auth screen.
 */
export function resolveBillingReturn(
  nextRaw: string | null | undefined,
  fallbackPath = "/account/billing",
): string {
  if (nextRaw) {
    try {
      const candidate = new URL(nextRaw);
      if (candidate.origin === new URL(appConfig.urls.app).origin) return candidate.toString();
    } catch {
      /* fall through */
    }
  }
  return buildAppUrl({ path: fallbackPath });
}

/** Public legal pages served on this auth origin so reviewers can open them without leaving the domain. */
export const LEGAL_URLS = Object.freeze({
  privacy: "/legal/privacy",
  terms: "/legal/terms",
  refunds: "/legal/refunds",
  pricing: "/pricing",
  status: buildLandingUrl({ path: "/status" }),
});

/**
 * Resolve the post-auth redirect target.
 *
 * Order of preference:
 *   1. `next` query parameter (must be an `appConfig.urls.app`-prefixed URL —
 *      anything else is rejected to avoid open-redirect attacks).
 *   2. `appConfig.urls.app` root.
 */
export function resolvePostAuthRedirect(nextRaw: string | null | undefined): string {
  if (!nextRaw) return buildAppUrl();
  try {
    const candidate = new URL(nextRaw);
    const appTarget = new URL(appConfig.urls.app);
    const authTarget = new URL(appConfig.urls.auth);

    if (candidate.origin === appTarget.origin) {
      return candidate.toString();
    }

    // Billing screens on this auth project must survive the login hop.
    if (candidate.origin === authTarget.origin && BILLING_RETURN_PATHS.has(candidate.pathname)) {
      return candidate.toString();
    }

    // Extension pairing must return to the auth connect screen after login.
    if (
      candidate.origin === authTarget.origin &&
      (candidate.pathname === "/connect/extension" || candidate.pathname.startsWith("/connect/extension/"))
    ) {
      extensionPairingLog("Post-auth redirect to extension pairing", {
        pathname: candidate.pathname,
        hasInstallId: candidate.searchParams.has("installId"),
        hasRedirectUri: candidate.searchParams.has("redirect_uri"),
        hasState: candidate.searchParams.has("state"),
      });
      return candidate.toString();
    }
  } catch {
    /* ignore — fall through to the safe default */
  }
  return buildAppUrl();
}

export const ROUTES = Object.freeze({
  paths: AUTH_PATH,
  buildLoginUrl,
  buildSignupUrl,
  buildSignupProUrl,
  buildProUrl,
  buildUpgradeUrl,
  buildManageBillingUrl,
  buildAppUrl,
  buildLandingUrl,
  resolvePostAuthRedirect,
});

export type Routes = typeof ROUTES;
