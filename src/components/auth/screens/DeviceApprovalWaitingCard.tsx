import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Loader2, Smartphone } from "lucide-react";

import {
  cancelDeviceApprovalAction,
  pollDeviceApprovalAction,
  resendDeviceApprovalOtpAction,
  verifyDeviceApprovalOtpAction,
  type DeviceApprovalPending,
} from "@/lib/auth";
import { assignAuthRedirect } from "@/lib/auth/assign-redirect";
import { OtpInput } from "@/components/auth/OtpInput";
import { GhostButton, PrimaryButton, Section } from "@/components/auth/primitives";

interface DeviceApprovalWaitingCardProps {
  consent: DeviceApprovalPending;
  /** Post-auth redirect once mobile approves. */
  redirectTo: string;
  next?: string;
  onRejected: () => void;
  onCancel: () => void;
}

const POLL_MS = 1500;
const CODE_LENGTH = 6;

/**
 * Web waiting UI while a trusted mobile device approves this sign-in.
 * Matches the “Approve sign-in from your mobile device” design.
 * When email OTP fallback is present, also accept the 6-digit code here.
 */
export function DeviceApprovalWaitingCard({
  consent,
  redirectTo,
  next,
  onRejected,
  onCancel,
}: DeviceApprovalWaitingCardProps) {
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpHint, setOtpHint] = useState(consent.otpDestinationHint ?? null);
  const [emailOtpOpen, setEmailOtpOpen] = useState(false);
  const redirecting = useRef(false);
  const canUseEmailOtp = consent.fallback === "otp" || Boolean(consent.otpDestinationHint);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;

    const poll = async () => {
      if (cancelled || redirecting.current) return;
      try {
        const result = await pollDeviceApprovalAction({
          data: { alertId: consent.alertId, next: next ?? null },
        });
        if (cancelled || redirecting.current) return;

        if (result.status === "confirmed") {
          redirecting.current = true;
          assignAuthRedirect(result.redirectTo || redirectTo);
          return;
        }
        if (result.status === "rejected") {
          onRejected();
          return;
        }
        if (result.status === "error") {
          setError(result.message);
        } else {
          setError(null);
        }
      } catch {
        if (!cancelled) {
          setError("Could not check approval status. Retrying…");
        }
      } finally {
        if (!cancelled && !redirecting.current) {
          timer = window.setTimeout(poll, POLL_MS);
        }
      }
    };

    void poll();
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [consent.alertId, next, onRejected, redirectTo]);

  async function handleCancel() {
    if (cancelling || redirecting.current) return;
    setCancelling(true);
    try {
      await cancelDeviceApprovalAction();
    } catch {
      /* still leave the waiting UI */
    }
    onCancel();
  }

  async function submitOtp(event: FormEvent) {
    event.preventDefault();
    if (otpLoading || redirecting.current) return;
    if (otpCode.length !== CODE_LENGTH) {
      setError("Enter the 6-digit code from your email");
      return;
    }
    setOtpLoading(true);
    setError(null);
    try {
      const result = await verifyDeviceApprovalOtpAction({
        data: { alertId: consent.alertId, code: otpCode, next: next ?? null },
      });
      if (result.status === "confirmed") {
        redirecting.current = true;
        assignAuthRedirect(result.redirectTo || redirectTo);
        return;
      }
      setError(result.message);
    } catch {
      setError("Could not verify the code. Try again.");
    } finally {
      setOtpLoading(false);
    }
  }

  async function resendOtp() {
    setError(null);
    try {
      const result = await resendDeviceApprovalOtpAction({
        data: { alertId: consent.alertId },
      });
      if (result.status === "ok") {
        if (result.destinationHint) setOtpHint(result.destinationHint);
        setError(result.message ?? "Code sent. Check your email.");
        return;
      }
      setError(result.message);
    } catch {
      setError("Could not resend the code. Try again.");
    }
  }

  return (
    <Section>
      <div className="flex flex-col items-center text-center">
        <div className="relative mb-8">
          <div className="grid h-[88px] w-[88px] place-items-center rounded-[28px] bg-primary/10 text-primary">
            <Smartphone className="h-11 w-11 stroke-[1.5]" aria-hidden />
          </div>
          <span className="absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm ring-[3px] ring-background">
            <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden />
          </span>
        </div>

        <h1 className="text-[28px] leading-[1.15] font-semibold tracking-tight text-foreground max-w-[22rem]">
          Approve sign-in from your mobile device
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-muted-foreground max-w-[24rem]">
          Open the NovaSafe mobile app and approve this new login to continue.
          {consent.deviceName ? (
            <>
              {" "}
              Request from{" "}
              <span className="text-foreground font-medium">
                {consent.deviceName}
                {consent.platform ? ` · ${consent.platform}` : ""}
              </span>
              .
            </>
          ) : null}
        </p>

        <div className="mt-8 inline-flex items-center gap-2.5 text-[13px] font-medium text-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden />
          <span>Waiting for your approval…</span>
        </div>

        {error ? (
          <p className="mt-4 text-[12.5px] text-muted-foreground max-w-[24rem]" role="status">
            {error}
          </p>
        ) : null}
      </div>

      {/* Email OTP is opt-in so this card never looks like the app-code screen. */}
      {canUseEmailOtp ? (
        <div className="mt-8 space-y-4">
          {!emailOtpOpen ? (
            <button
              type="button"
              onClick={() => setEmailOtpOpen(true)}
              className="w-full text-center text-[12.5px] text-muted-foreground hover:text-foreground transition-colors"
            >
              Approve via email code instead
            </button>
          ) : (
            <form onSubmit={submitOtp} className="space-y-4 text-left" noValidate>
              <p className="text-[12.5px] text-muted-foreground text-center">
                Email approval code
                {otpHint ? (
                  <>
                    {" "}
                    sent to <span className="font-medium text-foreground">{otpHint}</span>
                  </>
                ) : null}
                . This is not the app-code from Manage Devices.
              </p>
              <OtpInput
                length={CODE_LENGTH}
                value={otpCode}
                onChange={setOtpCode}
                disabled={otpLoading || cancelling}
                ariaLabel="Device approval email code"
              />
              <PrimaryButton
                type="submit"
                loading={otpLoading}
                disabled={otpCode.length !== CODE_LENGTH}
              >
                {otpLoading ? "Verifying…" : "Verify email code"}
              </PrimaryButton>
              <button
                type="button"
                onClick={() => void resendOtp()}
                className="w-full text-center text-[12px] text-muted-foreground hover:text-foreground transition-colors"
              >
                Resend email code
              </button>
            </form>
          )}
        </div>
      ) : null}

      <div className="mt-10">
        <GhostButton type="button" onClick={handleCancel} disabled={cancelling}>
          {cancelling ? "Cancelling…" : "Cancel"}
        </GhostButton>
      </div>
    </Section>
  );
}
