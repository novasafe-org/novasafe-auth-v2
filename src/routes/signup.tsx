import { createFileRoute, Outlet } from "@tanstack/react-router";

import { rejectAuthenticatedVisitors } from "@/lib/auth/guest-guard";
import { AUTH_PATH, buildProUrl } from "@/config";

/**
 * `/signup` parent layout.
 *
 * The signup space has two distinct surfaces:
 *   - `/signup`      → free signup       (see `signup.index.tsx`)
 *   - `/signup/pro`  → pro signup + paywall (see `signup.pro.tsx`)
 *
 * They share NO component state — only the URL prefix — so this layout is
 * intentionally minimal: a passthrough `<Outlet />` whose only job is to
 * keep TanStack Router's nested-route convention happy. Both children
 * render their own `AuthShell` so visual layout stays consistent without
 * coupling the two flows together.
 */

export const Route = createFileRoute("/signup")({
  ssr: false,
  beforeLoad: ({ location }) => {
    // Signed-in visitors choosing Pro on the pricing page go straight to upgrade.
    if (location.pathname === AUTH_PATH.SignupPro || location.pathname === `${AUTH_PATH.SignupPro}/`) {
      const search = location.search as { next?: unknown; ref?: unknown };
      return rejectAuthenticatedVisitors(
        buildProUrl({
          next: typeof search.next === "string" ? search.next : undefined,
          ref: typeof search.ref === "string" ? search.ref.slice(0, 64) : undefined,
        }),
      );
    }
    return rejectAuthenticatedVisitors();
  },
  component: SignupLayoutRoute,
});

function SignupLayoutRoute() {
  return <Outlet />;
}
