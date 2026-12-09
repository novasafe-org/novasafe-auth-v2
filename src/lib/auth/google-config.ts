import { authConfig } from "@/config";

/**
 * Product-stage UI gate. Keep Google OAuth handlers/config wired; only hide buttons.
 * Flip to `true` when Google sign-in should be offered again.
 */
export const GOOGLE_SIGN_IN_UI_ENABLED = false;

/** Whether login/signup screens should render the Google button. */
export function isGoogleSignInUiEnabled(): boolean {
  return GOOGLE_SIGN_IN_UI_ENABLED;
}

/** Google web client id — runtime server .env with optional build-time fallback. */
export function getGoogleWebClientId(): string {
  if (typeof window !== "undefined") {
    const fromRuntime = window.__NS_PUBLIC_ENV__?.VITE_GOOGLE_WEB_CLIENT_ID?.trim();
    if (fromRuntime) return fromRuntime;
  }
  return authConfig.google.webClientId.trim();
}

export function isGoogleSignInEnabled(): boolean {
  return getGoogleWebClientId().length > 0;
}
