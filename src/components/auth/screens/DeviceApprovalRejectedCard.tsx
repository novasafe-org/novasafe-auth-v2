import { Laptop, RefreshCw } from "lucide-react";

import { PrimaryButton, Section } from "@/components/auth/primitives";

interface DeviceApprovalRejectedCardProps {
  onTryAgain: () => void;
  onReturnToSignIn: () => void;
}

/**
 * Shown when a trusted mobile device rejects this web sign-in.
 * Matches the “Sign-in request rejected” design.
 */
export function DeviceApprovalRejectedCard({
  onTryAgain,
  onReturnToSignIn,
}: DeviceApprovalRejectedCardProps) {
  return (
    <Section>
      <div className="flex flex-col items-center text-center">
        <div className="mb-7 grid h-[88px] w-[88px] place-items-center rounded-full bg-destructive/10 text-destructive">
          <span className="relative inline-flex">
            <Laptop className="h-10 w-10 stroke-[1.5]" aria-hidden />
            <span
              className="pointer-events-none absolute inset-[-6px] rounded-full border-2 border-destructive"
              aria-hidden
            />
            <span
              className="pointer-events-none absolute left-1/2 top-1/2 h-[2px] w-[52px] -translate-x-1/2 -translate-y-1/2 rotate-[-32deg] bg-destructive"
              aria-hidden
            />
          </span>
        </div>

        <h1 className="text-[28px] leading-[1.15] font-semibold tracking-tight text-foreground">
          Sign-in request rejected
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-muted-foreground max-w-[24rem]">
          The new device login was rejected from your NovaSafe mobile app.
        </p>
      </div>

      <div className="mt-10 space-y-3">
        <PrimaryButton type="button" onClick={onTryAgain}>
          <RefreshCw className="h-4 w-4" aria-hidden />
          Try again
        </PrimaryButton>
        <button
          type="button"
          onClick={onReturnToSignIn}
          className="flex h-11 w-full items-center justify-center rounded-[10px] border border-border bg-card text-[14px] font-medium text-foreground transition hover:bg-secondary"
        >
          Return to sign in
        </button>
      </div>
    </Section>
  );
}
