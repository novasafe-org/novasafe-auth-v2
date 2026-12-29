import { LegalLayout } from "@/components/site/LegalLayout";
import { P, L } from "./_sections";

export default function RefundsPage() {
  return (
    <LegalLayout
      title="Refund Policy"
      updated="December 29, 2026"
      intro="This Refund Policy explains how cancellations and refunds work for paid NovaSafe subscriptions. It forms part of our Terms of Service."
      sections={[
        {
          id: "merchant",
          title: "Merchant of Record",
          body: <P>Our order process is conducted by our online reseller Paddle.com. Paddle.com is the Merchant of Record for all our orders. Paddle provides all customer service inquiries and handles returns.</P>,
        },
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
                "Monthly and yearly subscriptions are fully refundable within 30 days of the charge.",
                "After 30 days, fees already paid are not refundable except where applicable law requires otherwise.",
              ]}
            />
          ),
        },
        {
          id: "request",
          title: "Requesting a refund",
          body: <P>To request a refund, reply to your purchase receipt, email support@novasafe.io from the address on your account, or contact Paddle at paddle.net. Approved refunds are returned to the original payment method.</P>,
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
