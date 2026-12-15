import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { rejectAuthenticatedVisitors } from "@/lib/auth/guest-guard";
import {
  restorePendingDeviceApprovalAction,
  type DeviceApprovalPending,
} from "@/lib/auth";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginCard } from "@/components/auth/screens/LoginCard";
import { ForgotPasswordCard } from "@/components/auth/screens/ForgotPasswordCard";
import { TwoFactorCard } from "@/components/auth/screens/TwoFactorCard";
import { DeviceApprovalWaitingCard } from "@/components/auth/screens/DeviceApprovalWaitingCard";
import { DeviceApprovalRejectedCard } from "@/components/auth/screens/DeviceApprovalRejectedCard";
import { QrLoginCard } from "@/components/auth/screens/QrLoginCard";
import { AppCodeLoginCard } from "@/components/auth/screens/AppCodeLoginCard";
import { buildSignupUrl } from "@/config";

/**
 * `/login` — production-grade email + password sign-in.
 *
 * The `next` and `ref` query parameters are accepted (forwarded by landing
 * CTAs and other surfaces) but neither is used to control which screen is
 * rendered — that's a property of the path itself, by design.
 */

const loginSearchSchema = z.object({
  next: z.string().url().optional().catch(undefined),
  ref: z.string().max(64).optional().catch(undefined),
});

export const Route = createFileRoute("/login")({
  ssr: false,
  // Guest-only: validates the real session cookie. A pending device-approval
  // cookie alone must not redirect away from the waiting UI.
  beforeLoad: ({ search }) => rejectAuthenticatedVisitors(search.next),
  validateSearch: (search) => loginSearchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Sign in — NovaSafe" },
      {
        name: "description",
        content: "Sign in to NovaSafe. Decrypted on your device, never on our servers.",
      },
    ],
  }),
  component: LoginRoute,
});

type Stage =
  | { kind: "login" }
  | { kind: "forgot"; initialEmail?: string }
  | { kind: "qr" }
  | { kind: "app-code" }
  | { kind: "two-factor"; email: string; message: string }
  | {
      kind: "device-approval";
      consent: DeviceApprovalPending;
      redirectTo: string;
    }
  | { kind: "device-rejected" };

function LoginRoute() {
  const { next } = Route.useSearch();
  const [stage, setStage] = useState<Stage>({ kind: "login" });
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [restoringApproval, setRestoringApproval] = useState(true);

  const onRejected = useCallback(() => setStage({ kind: "device-rejected" }), []);
  const onCancelWaiting = useCallback(() => setStage({ kind: "login" }), []);

  // Remount / confirm→app→login bounce: restore waiting from pending cookies.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const result = await restorePendingDeviceApprovalAction();
        if (cancelled) return;
        if (result.status === "waiting") {
          setStage({
            kind: "device-approval",
            consent: result.consent,
            redirectTo: result.redirectTo,
          });
        } else if (result.status === "confirmed") {
          window.location.assign(result.redirectTo);
          return;
        } else if (result.status === "rejected") {
          setStage({ kind: "device-rejected" });
        }
      } catch {
        /* stay on login */
      } finally {
        if (!cancelled) setRestoringApproval(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const kicker =
    stage.kind === "login"
      ? "Welcome back"
      : stage.kind === "forgot"
        ? "Account recovery"
        : stage.kind === "qr"
          ? "QR sign-in"
          : stage.kind === "app-code"
            ? "App code"
            : stage.kind === "device-approval" || stage.kind === "device-rejected"
              ? "Device approval"
              : "Two-factor";
  const headline =
    stage.kind === "login"
      ? "The vault that disappears when you don't need it."
      : stage.kind === "forgot"
        ? "Recovery, the way it should be — private and effortless."
        : stage.kind === "qr"
          ? "Scan once with a device you already trust."
          : stage.kind === "app-code"
            ? "A short code from your phone unlocks the web vault."
            : stage.kind === "device-approval"
              ? "Confirm this sign-in on a device you already trust."
              : stage.kind === "device-rejected"
                ? "That sign-in was blocked to keep your vault safe."
                : "A second factor that takes one second.";

  const showSignupCta =
    stage.kind === "login" ||
    stage.kind === "forgot" ||
    stage.kind === "two-factor" ||
    stage.kind === "qr" ||
    stage.kind === "app-code";

  if (restoringApproval && stage.kind === "login") {
    return (
      <AuthShell kicker="Device approval" headline="Checking your sign-in…" footer={null}>
        <div className="flex justify-center py-12 text-sm text-muted-foreground">
          Restoring approval status…
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      kicker={kicker}
      headline={headline}
      footer={null}
      topBarAction={
        showSignupCta ? (
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <span>New to NovaSafe?</span>
            <a
              href={buildSignupUrl()}
              className="font-medium text-foreground hover:text-primary transition-colors"
            >
              Create an account
            </a>
          </div>
        ) : undefined
      }
    >
      {stage.kind === "login" ? (
        <LoginCard
          next={next}
          loginNotice={loginNotice}
          onClearNotice={() => setLoginNotice(null)}
          onForgotPassword={(initialEmail) => setStage({ kind: "forgot", initialEmail })}
          onChooseQr={() => setStage({ kind: "qr" })}
          onChooseAppCode={() => setStage({ kind: "app-code" })}
          onTwoFactorRequired={(email, message) => setStage({ kind: "two-factor", email, message })}
          onDeviceApprovalRequired={(consent, redirectTo) =>
            setStage({ kind: "device-approval", consent, redirectTo })
          }
        />
      ) : stage.kind === "forgot" ? (
        <ForgotPasswordCard
          initialEmail={stage.initialEmail}
          onBackToLogin={() => {
            setLoginNotice(null);
            setStage({ kind: "login" });
          }}
          onComplete={(message) => {
            setLoginNotice(message);
            setStage({ kind: "login" });
          }}
        />
      ) : stage.kind === "qr" ? (
        <QrLoginCard next={next} onBack={() => setStage({ kind: "login" })} />
      ) : stage.kind === "app-code" ? (
        <AppCodeLoginCard next={next} onBack={() => setStage({ kind: "login" })} />
      ) : stage.kind === "two-factor" ? (
        <TwoFactorCard
          email={stage.email}
          next={next}
          onBack={() => setStage({ kind: "login" })}
          onDeviceApprovalRequired={(consent, redirectTo) =>
            setStage({ kind: "device-approval", consent, redirectTo })
          }
        />
      ) : stage.kind === "device-approval" ? (
        <DeviceApprovalWaitingCard
          consent={stage.consent}
          redirectTo={stage.redirectTo}
          next={next}
          onRejected={onRejected}
          onCancel={onCancelWaiting}
        />
      ) : (
        <DeviceApprovalRejectedCard
          onTryAgain={() => setStage({ kind: "login" })}
          onReturnToSignIn={() => setStage({ kind: "login" })}
        />
      )}
    </AuthShell>
  );
}
