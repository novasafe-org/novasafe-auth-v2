import { useCallback, useState, type ReactNode } from "react";

import {
  completeGoogleSignupAction,
  completeSignupAction,
  googleSignupValidateAction,
  requestSignupOtpAction,
  type CompleteSignupResult,
  type RequestOtpResult,
} from "@/lib/auth";
import { toAuthActionMessage, isExpectedAuthClientError } from "@/lib/auth/action-errors";
import { getGoogleWebClientId } from "@/lib/auth/google-config";
import { requestGoogleIdToken } from "@/lib/auth/google";
import { Section, Title } from "@/components/auth/primitives";
import { IdentityStep } from "@/components/auth/signup/IdentityStep";
import { PasswordStep } from "@/components/auth/signup/PasswordStep";
import { OtpStep } from "@/components/auth/signup/OtpStep";
import { SignupStepper } from "@/components/auth/signup/SignupStepper";

export interface SignupSuccess {
  user: { id: string; email: string; name?: string; picture?: string };
  fullName: string;
  redirectTo: string;
}

interface SignupCardProps {
  next?: string;
  /** Pro signup continues to payment after the account is created. */
  plan?: "free" | "pro";
  onComplete: (result: SignupSuccess) => void;
}

type GoogleSignupBundle = {
  viaGoogle: true;
  idToken: string;
  googleSignupIntentToken: string;
};

type Stage =
  | { step: "identity"; fullName: string; email: string; googleError: string | null }
  | {
      step: "password";
      fullName: string;
      email: string;
      passwordError: string | null;
      google?: GoogleSignupBundle;
    }
  | {
      step: "otp";
      fullName: string;
      email: string;
      password: string;
      otpError: string | null;
      otpNotice: string | null;
      cooldownSeconds: number;
      google?: GoogleSignupBundle;
    };

const RESEND_COOLDOWN_SECONDS = 30;

export function SignupCard({ next, plan = "free", onComplete }: SignupCardProps) {
  const [stage, setStage] = useState<Stage>({
    step: "identity",
    fullName: "",
    email: "",
    googleError: null,
  });
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleIdentityContinue = useCallback(
    ({ fullName, email }: { fullName: string; email: string }) => {
      setStage({ step: "password", fullName, email, passwordError: null });
    },
    [],
  );

  const handleGoogleSignup = useCallback(async () => {
    const clientId = getGoogleWebClientId();
    if (!clientId || googleLoading || stage.step !== "identity") return;
    setGoogleLoading(true);
    setStage({ ...stage, googleError: null });
    try {
      const idToken = await requestGoogleIdToken(clientId);
      const result = await googleSignupValidateAction({ data: { idToken } });
      if (result.status === "ok") {
        setStage({
          step: "password",
          fullName: result.fullName,
          email: result.email,
          passwordError: null,
          google: {
            viaGoogle: true,
            idToken: result.idToken,
            googleSignupIntentToken: result.googleSignupIntentToken,
          },
        });
        return;
      }
      setStage({ ...stage, googleError: result.message });
    } catch (err) {
      setStage({
        ...stage,
        googleError: toAuthActionMessage(err, "Google sign-up was cancelled or unavailable."),
      });
    } finally {
      setGoogleLoading(false);
    }
  }, [googleLoading, stage]);

  const handlePasswordSubmit = useCallback(
    async (password: string): Promise<boolean> => {
      if (stage.step !== "password") return false;
      let result: RequestOtpResult;
      try {
        result = await requestSignupOtpAction({ data: { email: stage.email } });
      } catch (err) {
        if (import.meta.env.DEV && !isExpectedAuthClientError(err)) {
          console.error("[SignupCard] requestSignupOtpAction failed", err);
        }
        setStage({
          ...stage,
          passwordError: toAuthActionMessage(
            err,
            "We couldn't send your verification code. Try again.",
          ),
        });
        return false;
      }
      if (result.status === "ok") {
        setStage({
          step: "otp",
          fullName: stage.fullName,
          email: stage.email,
          password,
          otpError: null,
          otpNotice: result.message ?? "Code sent. Check your inbox.",
          cooldownSeconds: RESEND_COOLDOWN_SECONDS,
          google: stage.google,
        });
        return true;
      }
      if (result.status === "rate-limited") {
        setStage({
          ...stage,
          passwordError: result.message || "Too many attempts. Try again later.",
        });
        return false;
      }
      setStage({ ...stage, passwordError: result.message });
      return false;
    },
    [stage],
  );

  const handleOtpSubmit = useCallback(
    async (otp: string): Promise<boolean> => {
      if (stage.step !== "otp") return false;

      if (stage.google?.viaGoogle) {
        let result;
        try {
          result = await completeGoogleSignupAction({
            data: {
              email: stage.email,
              fullName: stage.fullName,
              password: stage.password,
              otp,
              idToken: stage.google.idToken,
              googleSignupIntentToken: stage.google.googleSignupIntentToken,
              next: next ?? null,
            },
          });
        } catch (err) {
          setStage({
            ...stage,
            otpError: toAuthActionMessage(err, "Something went wrong. Try again in a moment."),
            otpNotice: null,
          });
          return false;
        }
        if (result.status === "ok") {
          onComplete({
            user: result.user,
            fullName: stage.fullName,
            redirectTo: result.redirectTo,
          });
          return true;
        }
        if (result.status === "invalid-otp") {
          setStage({ ...stage, otpError: result.message, otpNotice: null });
          return false;
        }
        if (result.status === "email-taken") {
          setStage({
            step: "identity",
            fullName: stage.fullName,
            email: stage.email,
            googleError: result.message,
          });
          return false;
        }
        setStage({ ...stage, otpError: result.message, otpNotice: null });
        return false;
      }

      let result: CompleteSignupResult;
      try {
        result = await completeSignupAction({
          data: {
            email: stage.email,
            fullName: stage.fullName,
            password: stage.password,
            otp,
            next: next ?? null,
          },
        });
      } catch (err) {
        if (import.meta.env.DEV && !isExpectedAuthClientError(err)) {
          console.error("[SignupCard] completeSignupAction failed", err);
        }
        setStage({
          ...stage,
          otpError: toAuthActionMessage(err, "Something went wrong. Try again in a moment."),
          otpNotice: null,
        });
        return false;
      }

      if (result.status === "ok") {
        onComplete({
          user: result.user,
          fullName: stage.fullName,
          redirectTo: result.redirectTo,
        });
        return true;
      }

      if (result.status === "invalid-otp") {
        setStage({ ...stage, otpError: result.message, otpNotice: null });
        return false;
      }

      if (result.status === "email-taken") {
        setStage({
          step: "identity",
          fullName: stage.fullName,
          email: stage.email,
          googleError: null,
        });
        return false;
      }

      setStage({ ...stage, otpError: result.message, otpNotice: null });
      return false;
    },
    [stage, next, onComplete],
  );

  const handleResendOtp = useCallback(async (): Promise<{
    ok: boolean;
    cooldownSeconds?: number;
    message?: string;
  }> => {
    if (stage.step !== "otp") return { ok: false };
    let result: RequestOtpResult;
    try {
      result = await requestSignupOtpAction({ data: { email: stage.email } });
    } catch (err) {
      setStage({
        ...stage,
        otpError: toAuthActionMessage(err, "We couldn't resend the code. Try again."),
        otpNotice: null,
      });
      return { ok: false };
    }

    if (result.status === "ok") {
      setStage({
        ...stage,
        otpError: null,
        otpNotice: "Code re-sent. Check your inbox.",
        cooldownSeconds: RESEND_COOLDOWN_SECONDS,
      });
      return { ok: true, cooldownSeconds: RESEND_COOLDOWN_SECONDS };
    }
    if (result.status === "rate-limited") {
      const wait = result.retryAfterSeconds ?? RESEND_COOLDOWN_SECONDS;
      setStage({
        ...stage,
        otpError: result.message,
        otpNotice: null,
        cooldownSeconds: wait,
      });
      return { ok: false, cooldownSeconds: wait };
    }
    setStage({ ...stage, otpError: result.message, otpNotice: null });
    return { ok: false };
  }, [stage]);

  const stepIndex: 0 | 1 | 2 = stage.step === "identity" ? 0 : stage.step === "password" ? 1 : 2;

  return (
    <Section>
      <SignupStepper current={stepIndex} />

      <StepBody stage={stage}>
        {stage.step === "identity" && (
          <>
            <Title
              title="Create your NovaSafe account"
              sub={
                plan === "pro"
                  ? "Create your account first. Pro payment comes next."
                  : "Free forever. No card required. End-to-end encrypted from day one."
              }
            />
            <IdentityStep
              defaults={{ fullName: stage.fullName, email: stage.email }}
              next={next}
              onContinue={handleIdentityContinue}
              onGoogleSignup={handleGoogleSignup}
              googleLoading={googleLoading}
              googleError={stage.googleError}
            />
          </>
        )}

        {stage.step === "password" && (
          <>
            <Title
              title="Pick a master password"
              sub={
                stage.google?.viaGoogle
                  ? "Google verified your email. Choose a master password — we still email you a 6-digit code to confirm before your account is created."
                  : "This unlocks every secret in your vault. Make it strong — you only have to remember this one."
              }
            />
            <PasswordStep
              email={stage.email}
              error={stage.passwordError}
              onBack={() =>
                setStage({
                  step: "identity",
                  fullName: stage.fullName,
                  email: stage.email,
                  googleError: null,
                })
              }
              onSubmit={handlePasswordSubmit}
            />
          </>
        )}

        {stage.step === "otp" && (
          <OtpStep
            email={stage.email}
            initialResendSeconds={stage.cooldownSeconds}
            error={stage.otpError}
            notice={stage.otpNotice}
            onBack={() =>
              setStage({
                step: "password",
                fullName: stage.fullName,
                email: stage.email,
                passwordError: null,
                google: stage.google,
              })
            }
            onSubmit={handleOtpSubmit}
            onResend={handleResendOtp}
          />
        )}
      </StepBody>
    </Section>
  );
}

function StepBody({ stage, children }: { stage: Stage; children: ReactNode }) {
  return (
    <div key={stage.step} className="space-y-7">
      {children}
    </div>
  );
}
