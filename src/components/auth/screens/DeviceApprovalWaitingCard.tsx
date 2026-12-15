import { useEffect, useRef, useState } from "react";
import { Check, Loader2, Smartphone } from "lucide-react";

import {
  cancelDeviceApprovalAction,
  pollDeviceApprovalAction,
  type DeviceApprovalPending,
} from "@/lib/auth";
import { GhostButton, Section } from "@/components/auth/primitives";

interface DeviceApprovalWaitingCardProps {
  consent: DeviceApprovalPending;
  /** Post-auth redirect once mobile approves. */
  redirectTo: string;
  next?: string;
  onRejected: () => void;
  onCancel: () => void;
}

const POLL_MS = 2500;

/**
 * Web waiting UI while a trusted mobile device approves this sign-in.
 * Matches the “Approve sign-in from your mobile device” design.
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
  const redirecting = useRef(false);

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
          window.location.assign(result.redirectTo || redirectTo);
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
        </p>

        <div className="mt-8 inline-flex items-center gap-2.5 text-[13px] font-medium text-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden />
          <span>Waiting for your approval…</span>
        </div>

        {error ? (
          <p className="mt-4 text-[12.5px] text-muted-foreground" role="status">
            {error}
          </p>
        ) : null}

        {consent.otpDestinationHint ? (
          <p className="mt-3 text-[12px] text-muted-foreground">
            You can also approve via the email code we sent to{" "}
            <span className="font-medium text-foreground">{consent.otpDestinationHint}</span>.
          </p>
        ) : null}
      </div>

      <div className="mt-10">
        <GhostButton type="button" onClick={handleCancel} disabled={cancelling}>
          {cancelling ? "Cancelling…" : "Cancel"}
        </GhostButton>
      </div>
    </Section>
  );
}
