import { createFileRoute, redirect } from "@tanstack/react-router";

// The wallet now lives at /wallet. Keep /app as a redirect
// so older links and bookmarks still work.
export const Route = createFileRoute("/_authenticated/app")({
  beforeLoad: () => {
    throw redirect({ to: "/wallet" });
  },
});
