import { createFileRoute } from "@tanstack/react-router";
import TermsPage from "@/pages/legal/Terms";

export const Route = createFileRoute("/legal/terms")({
  head: () => ({
    meta: [{ title: "Terms of Service — NovaSafe" }],
  }),
  component: TermsPage,
});
