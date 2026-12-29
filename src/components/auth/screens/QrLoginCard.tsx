import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2, QrCode, RefreshCw, Smartphone } from "lucide-react";
import QRCode from "qrcode";

import { pollQrLoginAction, startQrLoginAction } from "@/lib/auth";
import { assignAuthRedirect } from "@/lib/auth/assign-redirect";
import { toAuthActionMessage, isExpectedAuthClientError } from "@/lib/auth/action-errors";
import { ErrorBanner, GhostButton, PrimaryButton, Section, Title } from "@/components/auth/primitives";

interface QrLoginCardProps {
  next?: string;
  onBack: () => void;
  onRejected?: () => void;
}

const POLL_MS = 2000;

/**
 * Web QR sign-in: show a scannable code; phone scan finishes login immediately.
 */
export function QrLoginCard({ next, onBack, onRejected }: QrLoginCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [expiresIn, setExpiresIn] = useState(300);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const redirecting = useRef(false);
  const challengeIdRef = useRef<string | null>(null);
  const secretRef = useRef<string | null>(null);

  async function startChallenge() {
    setLoading(true);
    setError(null);
    setQrDataUrl(null);
    redirecting.current = false;
    try {
      const result = await startQrLoginAction();
      if (result.status !== "ok") {
        setError(result.message);
        setChallengeId(null);
        setSecret(null);
        challengeIdRef.current = null;
        secretRef.current = null;
        return;
      }
      challengeIdRef.current = result.challengeId;
      secretRef.current = result.secret;
      setChallengeId(result.challengeId);
      setSecret(result.secret);
      setExpiresIn(result.expiresInSeconds);
      const dataUrl = await QRCode.toDataURL(result.qrPayload, {
        errorCorrectionLevel: "M",
        margin: 2,
        width: 240,
        color: { dark: "#0f172a", light: "#ffffff" },
      });
      setQrDataUrl(dataUrl);
    } catch (err) {
      if (import.meta.env.DEV && !isExpectedAuthClientError(err)) {
        console.error("[QrLoginCard] start failed", err);
      }
      setError(toAuthActionMessage(err, "Could not start QR sign-in. Try again."));
      challengeIdRef.current = null;
      secretRef.current = null;
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void startChallenge();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- start once on mount
  }, []);

  useEffect(() => {
    if (!challengeId || !secret) return;
    let cancelled = false;
    let timer: number | undefined;

    const poll = async () => {
      if (cancelled || redirecting.current) return;
      const id = challengeIdRef.current;
      const sec = secretRef.current;
      if (!id || !sec) return;
      try {
        const result = await pollQrLoginAction({
          data: { challengeId: id, secret: sec, next: next ?? null },
        });
        if (cancelled || redirecting.current) return;

        if (result.status === "ok") {
          redirecting.current = true;
          assignAuthRedirect(result.redirectTo);
          return;
        }
        if (result.status === "rejected") {
          redirecting.current = true;
          onRejected?.();
          return;
        }
        if (result.status === "expired") {
          setError(result.message);
          setQrDataUrl(null);
          setChallengeId(null);
          setSecret(null);
          challengeIdRef.current = null;
          secretRef.current = null;
          return;
        }
        if (result.status === "error") {
          setError(result.message);
        } else {
          setError(null);
        }
      } catch {
        if (!cancelled) {
          setError("Could not check QR status. Retrying…");
        }
      } finally {
        if (!cancelled && !redirecting.current && challengeIdRef.current) {
          timer = window.setTimeout(poll, POLL_MS);
        }
      }
    };

    void poll();
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [challengeId, secret, next, onRejected]);

  useEffect(() => {
    if (!challengeId) return;
    const id = window.setInterval(() => {
      setExpiresIn((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [challengeId]);

  const minutes = Math.floor(expiresIn / 60);
  const seconds = expiresIn % 60;

  return (
    <Section>
      <button
        type="button"
        onClick={onBack}
        className="text-[12px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 mb-2 transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
      </button>

      <Title
        eyebrow="QR code"
        title="Scan with NovaSafe"
        sub="Open Manage Devices on your phone and tap Scan QR. Signing in finishes as soon as you scan — no password needed."
      />

      {error && <ErrorBanner message={error} />}

      <div className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-card p-5 shadow-xs">
        {loading ? (
          <div className="h-[240px] w-[240px] flex items-center justify-center text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt="NovaSafe web login QR code"
            width={240}
            height={240}
            className="rounded-xl"
          />
        ) : (
          <div className="h-[240px] w-[240px] flex flex-col items-center justify-center gap-2 text-muted-foreground">
            <QrCode className="h-10 w-10 opacity-40" />
            <span className="text-[12px]">QR unavailable</span>
          </div>
        )}

        <div className="flex items-start gap-3 w-full text-[12px]">
          <div className="h-9 w-9 rounded-xl bg-primary-soft flex items-center justify-center shrink-0">
            <Smartphone className="h-4 w-4 text-primary" />
          </div>
          <div>
            <div className="font-medium text-foreground">Waiting for scan…</div>
            <div className="text-muted-foreground">
              {challengeId && expiresIn > 0
                ? `Code refreshes in ${minutes}:${seconds.toString().padStart(2, "0")}`
                : "Generate a new code to continue"}
            </div>
          </div>
        </div>
      </div>

      <PrimaryButton type="button" loading={loading} onClick={() => void startChallenge()}>
        <RefreshCw className="h-4 w-4" />
        {qrDataUrl ? "Refresh QR code" : "Generate QR code"}
      </PrimaryButton>

      <GhostButton type="button" onClick={onBack} className="w-full">
        Use email and password instead
      </GhostButton>
    </Section>
  );
}
