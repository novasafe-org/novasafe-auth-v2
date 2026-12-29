import { appConfig } from "@/config";

/**
 * Complete a sign-in navigation. When the login form is embedded in the
 * novasafe.io modal, the parent window must move — assigning inside the
 * iframe would leave the marketing page behind.
 */
export function assignAuthRedirect(url: string): void {
  if (typeof window === "undefined") return;

  if (window.parent !== window) {
    window.parent.postMessage(
      { type: "novasafe-login-redirect", url },
      appConfig.urls.landing,
    );
    try {
      window.top?.location.assign(url);
      return;
    } catch {
      /* parent listener completes the navigation */
    }
  }

  window.location.assign(url);
}
