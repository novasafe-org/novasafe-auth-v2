import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Smartphone } from "lucide-react";

import {
  startAppCodeLoginAction,
  verifyAppCodeLoginAction,
  type DeviceApprovalPending,
  type LoginResult,
} from "@/lib/auth";
import { toAuthActionMessage, isExpectedAuthClientError } from "@/lib/auth/action-errors";
import { assignAuthRedirect } from "@/lib/auth/assign-redirect";
import { OtpInput } from "@/components/auth/OtpInput";
import {
  ErrorBanner,
  Field,
  GhostButton,
  Input,
  PrimaryButton,
  Section,
  Title,
} from "@/components/auth/primitives";

interface AppCodeLoginCardProps {
  next?: string;
  onBack: () => void;
  /** If verify ever returns device consent, leave this card entirely. */
  onDeviceApprovalRequired?: (consent: DeviceApprovalPending, redirectTo: string) => void;
}

const CODE_LENGTH = 6;

/**
 * Progressive app-code sign-in: email → Next → 6 digit boxes (replaces password).
 */
export function AppCodeLoginCard({ next, onBack, onDeviceApprovalRequired }: AppCodeLoginCardProps) {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [expiresIn, setExpiresIn] = useState(60);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filled = code.length === CODE_LENGTH;

  async function submitEmail(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Enter a valid email address");
      return;
    }

    setLoading(true);
    try {
      const result = await startAppCodeLoginAction({ data: { email: trimmed } });
      if (result.status !== "ok") {
        setError(result.message);
        return;
      }
      setChallengeId(result.challengeId);
      setSecret(result.secret);
      setExpiresIn(result.expiresInSeconds);
      setCode("");
      setStep("code");
    } catch (err) {
      if (import.meta.env.DEV && !isExpectedAuthClientError(err)) {
        console.error("[AppCodeLoginCard] start failed", err);
      }
      setError(toAuthActionMessage(err, "Could not start app-code sign-in. Try again."));
    } finally {
      setLoading(false);
    }
  }

  async function submitCode(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!challengeId || !secret) {
      setError("Sign-in session expired. Enter your email again.");
      setStep("email");
      return;
    }
    if (!filled) {
      setError("Enter the 6-digit code from your phone");
      return;
    }

    setLoading(true);
    let result: LoginResult;
    try {
      result = await verifyAppCodeLoginAction({
        data: {
          challengeId,
          secret,
          code,
          next: next ?? null,
        },
      });
    } catch (err) {
      if (import.meta.env.DEV && !isExpectedAuthClientError(err)) {
        console.error("[AppCodeLoginCard] verify failed", err);
      }
      setError(toAuthActionMessage(err, "Could not verify the code. Try again."));
      setLoading(false);
      return;
    }

    if (result.status === "ok") {
      assignAuthRedirect(result.redirectTo);
      return;
    }

    setLoading(false);

    if (result.status === "device-approval-required") {
      // Never keep app-code UI mounted under waiting — hand off exclusively.
      onDeviceApprovalRequired?.(result.consent, result.redirectTo);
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

  return (
    <Section>
      <button
        type="button"
        onClick={onBack}
        className="text-[12px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 mb-2 transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
      </button>

      {step === "email" ? (
        <>
          <Title
            eyebrow="App code"
            title="Sign in with your phone"
            sub="Enter the email for your NovaSafe account. We'll show a short code on your phone under Manage Devices."
          />

          <form onSubmit={submitEmail} className="space-y-4" noValidate>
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

            <PrimaryButton type="submit" loading={loading}>
              {loading ? (
                "Starting…"
              ) : (
                <>
                  Next
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </PrimaryButton>
          </form>
        </>
      ) : (
        <>
          <Title
            eyebrow="App code"
            title="Enter the code from your phone"
            sub={
              <>
                Open <span className="text-foreground font-medium">Manage Devices</span> in
                NovaSafe. Enter the 6-digit code shown for{" "}
                <span className="text-foreground font-medium">{email.trim()}</span>.
              </>
            }
          />

          <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-xs">
            <div className="h-9 w-9 rounded-xl bg-primary-soft flex items-center justify-center">
              <Smartphone className="h-4 w-4 text-primary" />
            </div>
            <div className="text-[12px]">
              <div className="font-medium text-foreground">Code on your phone</div>
              <div className="text-muted-foreground">
                Valid about {expiresIn} seconds · tap Next after entering all digits
              </div>
            </div>
          </div>

          <form onSubmit={submitCode} className="space-y-5" noValidate>
            {error && <ErrorBanner message={error} />}

            <OtpInput
              length={CODE_LENGTH}
              value={code}
              onChange={setCode}
              disabled={loading}
              ariaLabel="App login code"
            />

            <PrimaryButton type="submit" loading={loading} disabled={!filled}>
              {loading ? (
                "Signing in…"
              ) : (
                <>
                  Next
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </PrimaryButton>
          </form>

          <GhostButton
            type="button"
            className="w-full"
            onClick={() => {
              setStep("email");
              setCode("");
              setChallengeId(null);
              setSecret(null);
              setError(null);
            }}
          >
            Use a different email
          </GhostButton>
        </>
      )}
    </Section>
  );
}
