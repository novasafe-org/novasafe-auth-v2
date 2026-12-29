import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { Loader2 } from "lucide-react";

import { rejectAuthenticatedVisitors } from "@/lib/auth/guest-guard";
import { restorePendingDeviceApprovalAction, type DeviceApprovalPending } from "@/lib/auth";
import { AUTH_REDIRECT_EVENT, assignAuthRedirect } from "@/lib/auth/assign-redirect";
import { AuthShell } from "@/components/auth/AuthShell";
import { NovaLogo } from "@/components/novasafe/visuals";
import { LegalLinks } from "@/components/auth/LegalLinks";
import { LoginCard } from "@/components/auth/screens/LoginCard";
import { ForgotPasswordCard } from "@/components/auth/screens/ForgotPasswordCard";
import { TwoFactorCard } from "@/components/auth/screens/TwoFactorCard";
import { DeviceApprovalWaitingCard } from "@/components/auth/screens/DeviceApprovalWaitingCard";
import { DeviceApprovalRejectedCard } from "@/components/auth/screens/DeviceApprovalRejectedCard";
import { QrLoginCard } from "@/components/auth/screens/QrLoginCard";
import { AppCodeLoginCard } from "@/components/auth/screens/AppCodeLoginCard";
import { buildLoginUrl, buildSignupUrl } from "@/config";

/**
 * `/login` — production-grade email + password sign-in.
 *
 * Exclusive stage machine: exactly one card mounts at a time (password waiting
 * never stacks with app-code / QR / login).
 *
 * Public start.novasafe.io sign-in is commented out below. Direct visits are
 * sent to the novasafe.io sign-in modal. The existing stage machine stays
 * mounted for the landing modal (`?embed=1`) so the current form is reused.
 */

const loginSearchSchema = z.object({
  next: z.string().url().optional().catch(undefined),
  ref: z.string().max(64).optional().catch(undefined),
  // TanStack parses `?embed=1` as the number 1. Keep that value so the URL stays `embed=1`.
  embed: z
    .union([z.literal(1), z.literal("1")])
    .optional()
    .catch(undefined),
});

export const Route = createFileRoute("/login")({
  ssr: false,
  // Guest-only: validates the real session cookie. A pending device-approval
  // cookie alone must not redirect away from the waiting UI.
  validateSearch: (search) => loginSearchSchema.parse(search),
  beforeLoad: async ({ search }) => {
    await rejectAuthenticatedVisitors(search.next);
    if (search.embed !== 1 && search.embed !== "1") {
      throw redirect({
        href: buildLoginUrl({
          next: search.next,
          ref: search.ref,
        }),
        replace: true,
      });
    }
  },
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
  const { next, embed } = Route.useSearch();
  const [stage, setStageRaw] = useState<Stage>({ kind: "login" });
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [restoringApproval, setRestoringApproval] = useState(true);
  const [openingApp, setOpeningApp] = useState(false);
  const stageRef = useRef<Stage>(stage);
  stageRef.current = stage;
  const embedded = embed === 1 || embed === "1";

  /** Exclusive transition — always replaces prior stage (no stacked cards). */
  const setStage = useCallback((nextStage: Stage) => {
    stageRef.current = nextStage;
    setStageRaw(nextStage);
  }, []);

  const onRejected = useCallback(() => setStage({ kind: "device-rejected" }), [setStage]);
  const onCancelWaiting = useCallback(() => setStage({ kind: "login" }), [setStage]);

  useEffect(() => {
    const onRedirect = () => setOpeningApp(true);
    window.addEventListener(AUTH_REDIRECT_EVENT, onRedirect);
    return () => window.removeEventListener(AUTH_REDIRECT_EVENT, onRedirect);
  }, []);

  // Remount / confirm→app→login bounce: restore waiting from pending cookies.
  // Blocks other stages until restore finishes so app-code never flashes under waiting.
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
          assignAuthRedirect(result.redirectTo);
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
  }, [setStage]);

  const goDeviceApproval = useCallback(
    (consent: DeviceApprovalPending, redirectTo: string) => {
      setStage({ kind: "device-approval", consent, redirectTo });
    },
    [setStage],
  );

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
          ? "Scan once with a device you already trust — you're in."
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

  if (openingApp) {
    return embedded ? (
      <EmbedLoginFrame>
        <OpeningAppState />
      </EmbedLoginFrame>
    ) : (
      <AuthShell kicker="Welcome back" headline="Opening your vault…" footer={null}>
        <OpeningAppState />
      </AuthShell>
    );
  }

  // While restoring, never mount login / app-code / QR — avoids stacked UIs.
  if (restoringApproval) {
    return embedded ? (
      <EmbedLoginFrame>
        <div className="flex justify-center py-12 text-sm text-muted-foreground">
          Restoring approval status…
        </div>
      </EmbedLoginFrame>
    ) : (
      // Public sign-in shell is paused. Kept here so the previous page can be restored.
      // <AuthShell kicker="Device approval" headline="Checking your sign-in…" footer={null}>
      //   <div className="flex justify-center py-12 text-sm text-muted-foreground">
      //     Restoring approval status…
      //   </div>
      // </AuthShell>
      <AuthShell kicker="Device approval" headline="Checking your sign-in…" footer={null}>
        <div className="flex justify-center py-12 text-sm text-muted-foreground">
          Restoring approval status…
        </div>
      </AuthShell>
    );
  }

  let card: ReactNode = null;
  switch (stage.kind) {
    case "login":
      card = (
        <LoginCard
          next={next}
          loginNotice={loginNotice}
          onClearNotice={() => setLoginNotice(null)}
          onForgotPassword={(initialEmail) => setStage({ kind: "forgot", initialEmail })}
          onChooseQr={() => setStage({ kind: "qr" })}
          onChooseAppCode={() => setStage({ kind: "app-code" })}
          onTwoFactorRequired={(email, message) => setStage({ kind: "two-factor", email, message })}
          onDeviceApprovalRequired={goDeviceApproval}
        />
      );
      break;
    case "forgot":
      card = (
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
      );
      break;
    case "qr":
      card = (
        <QrLoginCard
          next={next}
          onBack={() => setStage({ kind: "login" })}
          onRejected={() => setStage({ kind: "device-rejected" })}
        />
      );
      break;
    case "app-code":
      card = (
        <AppCodeLoginCard
          next={next}
          onBack={() => setStage({ kind: "login" })}
          onDeviceApprovalRequired={goDeviceApproval}
        />
      );
      break;
    case "two-factor":
      card = (
        <TwoFactorCard
          email={stage.email}
          next={next}
          onBack={() => setStage({ kind: "login" })}
          onDeviceApprovalRequired={goDeviceApproval}
        />
      );
      break;
    case "device-approval":
      card = (
        <DeviceApprovalWaitingCard
          key={stage.consent.alertId}
          consent={stage.consent}
          redirectTo={stage.redirectTo}
          next={next}
          onRejected={onRejected}
          onCancel={onCancelWaiting}
        />
      );
      break;
    case "device-rejected":
      card = (
        <DeviceApprovalRejectedCard
          onTryAgain={() => setStage({ kind: "login" })}
          onReturnToSignIn={() => setStage({ kind: "login" })}
        />
      );
      break;
  }

  /*
   * Public sign-in page (commented out, not deleted):
   *
   * return (
   *   <AuthShell
   *     kicker={kicker}
   *     headline={headline}
   *     showPricing
   *     topBarAction={...Create an account...}
   *   >
   *     {card}
   *   </AuthShell>
   * );
   *
   * The same cards render below for the landing modal embed.
   */
  if (embedded) {
    return <EmbedLoginFrame>{card}</EmbedLoginFrame>;
  }

  return (
    <AuthShell
      kicker={kicker}
      headline={headline}
      showPricing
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
      {card}
    </AuthShell>
  );
}

function EmbedLoginFrame({ children }: { children: ReactNode }) {
  const framed = typeof window !== "undefined" && window.parent !== window;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {framed ? null : (
        <div className="flex items-center px-4 pt-4">
          <NovaLogo />
        </div>
      )}
      <div className="mx-auto w-full max-w-[520px] px-4 py-6">
        {children}
        <div className="mt-8 flex items-center justify-center gap-4 text-[11px] text-muted-foreground">
          <LegalLinks />
        </div>
      </div>
    </div>
  );
}

function OpeningAppState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-sm text-muted-foreground">
      <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden />
      <span>Opening your vault…</span>
    </div>
  );
}
