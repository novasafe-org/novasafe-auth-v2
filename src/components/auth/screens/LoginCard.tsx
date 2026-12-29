import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Building2,
  ChevronDown,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  QrCode,
  Smartphone,
  X,
} from "lucide-react";

import { messageForGoogleOtpRequired } from "@/lib/auth/google-login-messages";
import {
  loginAction,
  googleLoginAction,
  type DeviceApprovalPending,
  type LoginResult,
} from "@/lib/auth";
import { toAuthActionMessage, isExpectedAuthClientError } from "@/lib/auth/action-errors";
import { assignAuthRedirect } from "@/lib/auth/assign-redirect";
import { useFeatureFlag } from "@/lib/feature-flags";
import {
  getGoogleWebClientId,
  isGoogleSignInEnabled,
  isGoogleSignInUiEnabled,
} from "@/lib/auth/google-config";
import { requestGoogleIdToken } from "@/lib/auth/google";
import {
  Divider,
  ErrorBanner,
  Field,
  Input,
  PrimaryButton,
  Section,
  Title,
} from "@/components/auth/primitives";

interface LoginCardProps {
  /** Optional `next` URL forwarded from the landing CTAs (open-redirect-safe). */
  next?: string;
  /** Shown after a successful password reset (non-error). */
  loginNotice?: string | null;
  onClearNotice?: () => void;
  /** Called when the backend reports `requiresTwoFactor`. */
  onTwoFactorRequired: (email: string, message: string) => void;
  /** Called when login needs It’s me / Not me on a trusted mobile device. */
  onDeviceApprovalRequired: (consent: DeviceApprovalPending, redirectTo: string) => void;
  /** Opens the forgot-password flow (same shell, different step). */
  onForgotPassword?: (email: string) => void;
  /** Switch to QR web login (no email/password). */
  onChooseQr?: () => void;
  /** Switch to progressive app-code web login. */
  onChooseAppCode?: () => void;
}

export function LoginCard({
  next,
  loginNotice,
  onClearNotice,
  onTwoFactorRequired,
  onDeviceApprovalRequired,
  onForgotPassword,
  onChooseQr,
  onChooseAppCode,
}: LoginCardProps) {
  const ssoEnabled = useFeatureFlag("sso");
  const enterpriseEnabled = useFeatureFlag("enterprise");
  const showEnterpriseSignIn = ssoEnabled || enterpriseEnabled;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [otherOpen, setOtherOpen] = useState(false);
  const otherRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!otherOpen) return;
    const onPointer = (event: MouseEvent) => {
      if (otherRef.current && !otherRef.current.contains(event.target as Node)) {
        setOtherOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOtherOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [otherOpen]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Enter a valid email address");
      return;
    }
    if (!password) {
      setError("Password is required");
      return;
    }

    setLoading(true);
    let result: LoginResult;
    try {
      result = await loginAction({ data: { email: trimmedEmail, password, next: next ?? null } });
    } catch (err) {
      if (import.meta.env.DEV && !isExpectedAuthClientError(err)) {
        console.error("[LoginCard] login action failed", err);
      }
      setError(
        toAuthActionMessage(err, "Something went wrong. Try again in a moment."),
      );
      setLoading(false);
      return;
    }

    if (result.status === "ok") {
      // Cross-subdomain handoff — full document navigation.
      assignAuthRedirect(result.redirectTo);
      return;
    }

    setLoading(false);

    if (result.status === "device-approval-required") {
      onDeviceApprovalRequired(result.consent, result.redirectTo);
      return;
    }

    if (result.status === "two-factor-required") {
      onTwoFactorRequired(result.email, result.message);
      return;
    }

    if (result.status === "subscription-blocked") {
      setError(
        result.message ||
          "Your subscription requires action before you can sign in. Please review your billing settings.",
      );
      return;
    }

    setError(result.message);
  }

  async function continueWithGoogle() {
    const clientId = getGoogleWebClientId();
    if (!clientId || googleLoading) {
      if (!clientId) {
        setError("Google Sign-In is not configured. Set VITE_GOOGLE_WEB_CLIENT_ID on the auth service.");
      }
      return;
    }
    setError(null);
    setGoogleLoading(true);
    try {
      const idToken = await requestGoogleIdToken(clientId);
      const result = await googleLoginAction({ data: { idToken, next: next ?? null } });
      if (result.status === "device-approval-required") {
        onDeviceApprovalRequired(result.consent, result.redirectTo);
        return;
      }
      if (result.status === "ok") {
        assignAuthRedirect(result.redirectTo);
        return;
      }
      if (result.status === "otp-required") {
        setError(
          result.message ||
            messageForGoogleOtpRequired(result.intent),
        );
        return;
      }
      setError(result.message);
    } catch (err) {
      if (import.meta.env.DEV && !isExpectedAuthClientError(err)) {
        console.error("[LoginCard] Google sign-in failed", err);
      }
      setError(toAuthActionMessage(err, "Google sign-in was cancelled or unavailable. Try again."));
    } finally {
      setGoogleLoading(false);
    }
  }

  return (
    <Section>
      <Title title="Sign in to NovaSafe" sub="Welcome back. Your vault is encrypted and waiting." />

      {isGoogleSignInUiEnabled() && (
        <>
          <div className="space-y-2">
            <button
              type="button"
              onClick={continueWithGoogle}
              disabled={!isGoogleSignInEnabled() || googleLoading || loading}
              title={
                isGoogleSignInEnabled()
                  ? undefined
                  : "Google Sign-In requires VITE_GOOGLE_WEB_CLIENT_ID"
              }
              className="group w-full h-11 rounded-[10px] bg-card border border-border text-[13px] font-medium inline-flex items-center justify-center gap-2.5 shadow-xs disabled:opacity-60 disabled:cursor-not-allowed hover:bg-secondary transition-colors"
            >
              <span className="text-foreground">
                <KeyRound className="h-4 w-4" />
              </span>
              {googleLoading ? "Connecting to Google..." : "Continue with Google"}
            </button>
            {/* <SocialPlaceholder icon={<KeyRound className="h-4 w-4" />} label="Sign in with Passkey" /> */}
          </div>

          <Divider label="or" />
        </>
      )}

      <form onSubmit={submit} className="space-y-4" noValidate>
        {loginNotice && !error && (
          <div className="rounded-xl border border-primary/30 bg-primary-soft/40 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-foreground flex items-start justify-between gap-3">
            <span>{loginNotice}</span>
            {onClearNotice && (
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground shrink-0 p-0.5 cursor-pointer"
                onClick={onClearNotice}
                aria-label="Dismiss message"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
        {error && <ErrorBanner message={error} />}

        <Field label="Email">
          <Input
            type="email"
            required
            autoComplete="email"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>

        <Field
          label="Password"
          hint={
            <button
              type="button"
              className="text-[11px] text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              onClick={() => {
                setError(null);
                onForgotPassword?.(email.trim());
              }}
            >
              Forgot password?
            </button>
          }
        >
          <div className="relative">
            <Input
              id="login-password"
              type={show ? "text" : "password"}
              required
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label={show ? "Hide password" : "Show password"}
            >
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>

        <PrimaryButton type="submit" loading={loading}>
          {loading ? (
            "Signing in…"
          ) : (
            <>
              <Lock className="h-4 w-4" /> Unlock vault
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </PrimaryButton>
      </form>

      <Divider label="or" />

      <div className="relative" ref={otherRef}>
        <button
          type="button"
          onClick={() => setOtherOpen((o) => !o)}
          aria-expanded={otherOpen}
          aria-haspopup="menu"
          className="w-full h-11 rounded-[10px] bg-card border border-border text-[13px] font-medium inline-flex items-center justify-center gap-2 shadow-xs hover:bg-secondary transition-colors"
        >
          Sign in with other options
          <ChevronDown
            className={`h-4 w-4 text-muted-foreground transition-transform ${otherOpen ? "rotate-180" : ""}`}
          />
        </button>
        {otherOpen && (
          <div
            role="menu"
            className="absolute z-20 mt-2 w-full rounded-xl border border-border bg-card shadow-lg overflow-hidden"
          >
            <button
              type="button"
              role="menuitem"
              className="w-full px-3.5 py-3 text-left text-[13px] hover:bg-secondary inline-flex items-center gap-2.5 transition-colors"
              onClick={() => {
                setOtherOpen(false);
                onChooseQr?.();
              }}
            >
              <QrCode className="h-4 w-4 text-primary" />
              <span>
                <span className="block font-medium text-foreground">QR code</span>
                <span className="block text-[11px] text-muted-foreground">
                  Scan with the NovaSafe app on your phone
                </span>
              </span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="w-full px-3.5 py-3 text-left text-[13px] hover:bg-secondary inline-flex items-center gap-2.5 border-t border-border transition-colors"
              onClick={() => {
                setOtherOpen(false);
                onChooseAppCode?.();
              }}
            >
              <Smartphone className="h-4 w-4 text-primary" />
              <span>
                <span className="block font-medium text-foreground">App code</span>
                <span className="block text-[11px] text-muted-foreground">
                  Enter a short code shown under Manage Devices
                </span>
              </span>
            </button>
          </div>
        )}
      </div>

      {showEnterpriseSignIn && (
        <>
          <Divider label="organization" />
          <button
            type="button"
            disabled
            className="w-full h-11 rounded-[10px] bg-card border border-border text-[13px] font-medium inline-flex items-center justify-center gap-2.5 shadow-xs opacity-80 cursor-not-allowed"
            title="Enterprise SSO sign-in launches when the feature flag is enabled in production"
          >
            <Building2 className="h-4 w-4" />
            Continue with SSO
          </button>
        </>
      )}
    </Section>
  );
}
