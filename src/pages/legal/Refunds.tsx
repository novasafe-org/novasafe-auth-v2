import { LegalLayout } from "@/components/site/LegalLayout";
import { P, L } from "./_sections";

export default function RefundsPage() {
  return (
    <LegalLayout
      title="Refund Policy"
      updated="May 1, 2026"
      intro="This Refund Policy explains how cancellations and refunds work for paid NovaSafe subscriptions. It forms part of our Terms of Service."
      sections={[
        {
          id: "cancellation",
          title: "Cancellation",
          body: <P>Paid subscriptions renew automatically at the end of each billing period until cancelled. You can cancel at any time from your account settings; cancellation takes effect at the end of the current billing period.</P>,
        },
        {
          id: "refunds",
          title: "Refund eligibility",
          body: (
            <L
              items={[
                "Yearly subscriptions are fully refundable within 30 days of the initial charge.",
                "Monthly subscriptions are billed in advance and are non-refundable except as required by applicable law.",
              ]}
            />
          ),
        },
        {
          id: "request",
          title: "Requesting a refund",
          body: <P>To request a refund, reply to your purchase receipt or email support@novasafe.io from the address on your account. Approved refunds are returned to the original payment method.</P>,
        },
        {
          id: "terms",
          title: "Terms",
          body: (
            <P>
              For the full billing terms, see our{" "}
              <a href="/legal/terms" className="text-primary hover:underline">
                Terms of Service
              </a>
              .
            </P>
          ),
        },
      ]}
    />
  );
}
