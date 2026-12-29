import { createFileRoute, redirect } from "@tanstack/react-router";

import { AUTH_PATH } from "@/config";
import { redirectIfAuthenticatedAction } from "@/lib/auth/server-actions";

/**
 * The bare auth domain is the public checkout host. Signed-in visitors go to
 * the vault. Everyone else lands on signup, which shows the product, prices,
 * and legal links without leaving start.novasafe.io.
 *
 * Previous behavior (commented out, not deleted):
 *   throw redirect({ href: buildLoginUrl(...), replace: true });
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
      to: AUTH_PATH.Signup,
      search: {
        next: typeof params.next === "string" ? params.next : undefined,
        ref: typeof params.ref === "string" ? params.ref : undefined,
      },
      replace: true,
    });
  },
});
