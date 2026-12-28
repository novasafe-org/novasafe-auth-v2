import { createFileRoute } from "@tanstack/react-router";
import RefundsPage from "@/pages/legal/Refunds";

export const Route = createFileRoute("/legal/refunds")({
  head: () => ({
    meta: [{ title: "Refund Policy — NovaSafe" }],
  }),
  component: RefundsPage,
});
