import { createFileRoute } from "@tanstack/react-router";
import { AuthPricingSection } from "@/components/pricing/AuthPricingSection";
import { PublicPageShell } from "@/components/site/PublicPageShell";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing — NovaSafe" },
      {
        name: "description",
        content: "NovaSafe Free is $0. NovaSafe Pro is $3.99 per month or $39.99 per year.",
      },
    ],
  }),
  component: PricingRoute,
});

function PricingRoute() {
  return (
    <PublicPageShell>
      <AuthPricingSection />
    </PublicPageShell>
  );
}
