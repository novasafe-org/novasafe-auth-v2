import { createFileRoute } from "@tanstack/react-router";
import PrivacyPage from "@/pages/legal/Privacy";

export const Route = createFileRoute("/legal/privacy")({
  head: () => ({
    meta: [{ title: "Privacy Policy — NovaSafe" }],
  }),
  component: PrivacyPage,
});
