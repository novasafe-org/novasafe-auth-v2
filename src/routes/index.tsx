import { createFileRoute, redirect } from "@tanstack/react-router";

import { buildLoginUrl } from "@/config";
import { redirectIfAuthenticatedAction } from "@/lib/auth/server-actions";

/**
 * The bare auth domain has no UI of its own. Signed-in visitors go to the
 * vault. Everyone else is sent to the novasafe.io sign-in modal, forwarding
 * any `next` / `ref` query parameters along.
 *
 * Previous behavior (commented out, not deleted):
 *   throw redirect({ to: AUTH_PATH.Login, search, replace: true });
 */
export const Route = createFileRoute("/")({
  beforeLoad: async ({ search }) => {
    const { redirectTo } = await redirectIfAuthenticatedAction({ data: {} });
    if (redirectTo) {
      throw redirect({ href: redirectTo, replace: true });
    }
    const params = search as Record<string, string | undefined>;
    throw redirect({
      href: buildLoginUrl({
        next: typeof params.next === "string" ? params.next : undefined,
        ref: typeof params.ref === "string" ? params.ref : undefined,
      }),
      replace: true,
    });
  },
});
