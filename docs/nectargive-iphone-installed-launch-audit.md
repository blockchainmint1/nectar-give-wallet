# NectarGIVE iPhone installed-app launch — independent audit handoff

**Date:** December 6, 2026  
**Request:** Bobby reported that every tap of the installed iPhone Home Screen icon opened the public homepage instead of the wallet. He subsequently confirmed it happens every time.  
**Code version:** The final git commit ID is recorded in the delivered copy of this note.  
**Publication state:** Not published. Independent auditor approval is required before release.

## Summary for approval

The cause was the web app manifest's `start_url: "/"`, which explicitly told installed icons to open the public homepage. The wallet route itself had no homepage redirect.

The fix has two parts:

1. New installed icons use `start_url: "/wallet"`.
2. Existing icons can retain their original start URL on iOS. When such an icon loads `/` in standalone mode, the homepage performs a one-time client-side redirect to `/wallet`.

The compatibility redirect runs only for the initial installed-app homepage launch. Normal browser visits to `/`, direct wallet launches, and an in-app link from `/wallet` to the public homepage are not redirected. A module-level launch-checked guard prevents a homepage/wallet loop after the first launch.

## Security and privacy assessment

- No wallet key, recovery phrase, passkey, password, session, payment, Give, POP, NFC, backend, database, API, or environment-setting code changed.
- No automatic unlock or session persistence was introduced. The existing rule remains: reload locks the wallet. A locked wallet shows its normal unlock screen; no wallet shows setup; an unlocked in-memory wallet shows its dashboard.
- The redirect is same-origin and path-only. It rejects a cross-origin initial navigation entry and has no externally supplied destination.
- Public community content remains available at `/` in a normal browser and through the in-app homepage link. Content discovery does not require wallet unlock.
- Offline/service-worker configuration was not changed. No forced reload was added, because reloading can lock an active wallet.

## Files changed

- `public/manifest.json` — installed launch address changed from `/` to `/wallet`.
- `src/lib/installed-app-launch.ts` — new pure same-origin launch-decision helper.
- `src/routes/index.tsx` — initial standalone-launch compatibility redirect and one-time guard.
- `src/lib/installed-app.test.ts` — manifest and launch regression coverage.
- `docs/nectargive-feature-guide-remix-addendum.md` — tester/support guidance and verified limitations.
- `roadmap.md` — completion state and remaining real-device/publication blocker.

## Verification performed

- Full suite: **283 tests passed across 37 files**.
- Installed-launch suite: **9 tests passed**, covering the new manifest start address, existing-icon redirect, ordinary browser homepage, direct wallet launch, in-app homepage navigation, one-time behavior, and cross-origin refusal.
- `git diff --check` passed.
- Preview build log reported `build OK` after the edits.
- Playwright at **393×852**, with an iPhone Safari user agent and standalone display mode:
  - An existing-icon-style launch from `/` reached `/wallet` and displayed wallet setup.
  - Direct `/wallet` launch remained on the wallet.
  - Ordinary non-standalone Safari remained on the public homepage.
  - After the old-icon compatibility redirect, the **NectarGIVE home** link opened `/` and stayed there.
  - No browser page errors were captured.
- Screenshots were visually inspected for the wallet and public homepage outcomes.

## Not verified / release steps

- No physical iPhone was used; browser emulation is not a real-device installation test.
- The published Home Screen icon has not been tested because this change is not published.
- After audit approval and publication, Bobby should tap the existing icon and confirm it opens the wallet or unlock screen. The compatibility redirect means reinstalling should not be necessary once the phone receives the updated app code.

## Complete application code patch

```diff
diff --git a/public/manifest.json b/public/manifest.json
--- a/public/manifest.json
+++ b/public/manifest.json
@@
-  "start_url": "/",
+  "start_url": "/wallet",

diff --git a/src/lib/installed-app-launch.ts b/src/lib/installed-app-launch.ts
new file mode 100644
--- /dev/null
+++ b/src/lib/installed-app-launch.ts
@@
+/**
+ * Existing Home Screen icons can retain the old `/` start URL. Redirect only
+ * that initial installed-app launch; ordinary browser visits and in-app links
+ * to the public homepage must remain available.
+ */
+export function installedWalletLaunch(
+  currentHref: string,
+  initialHref: string | undefined,
+  standalone: boolean,
+  launchAlreadyChecked = false,
+): "/wallet" | null {
+  if (!standalone || launchAlreadyChecked) return null;
+  try {
+    const current = new URL(currentHref);
+    const initial = new URL(initialHref ?? currentHref, current.origin);
+    if (current.origin !== initial.origin) return null;
+    if (current.pathname !== "/" || initial.pathname !== "/") return null;
+    return "/wallet";
+  } catch {
+    return null;
+  }
+}

diff --git a/src/routes/index.tsx b/src/routes/index.tsx
--- a/src/routes/index.tsx
+++ b/src/routes/index.tsx
@@
-import { createFileRoute, Link } from "@tanstack/react-router";
+import { useEffect } from "react";
+import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
+import { installedWalletLaunch } from "@/lib/installed-app-launch";
@@
+let installedLaunchChecked = false;
+
 function Home() {
   const { status } = useWallet();
+  const navigate = useNavigate();
+
+  useEffect(() => {
+    if (installedLaunchChecked) return;
+    installedLaunchChecked = true;
+    const navigationEntry = window.performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
+    const standalone = window.matchMedia("(display-mode: standalone)").matches ||
+      window.matchMedia("(display-mode: fullscreen)").matches ||
+      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
+    const target = installedWalletLaunch(window.location.href, navigationEntry?.name, standalone);
+    if (target) void navigate({ to: target, replace: true });
+  }, [navigate]);
+
   const walletLabel = status === "locked" ? "Unlock wallet" : status === "none" ? "Set up wallet" : "Open wallet";

diff --git a/src/lib/installed-app.test.ts b/src/lib/installed-app.test.ts
--- a/src/lib/installed-app.test.ts
+++ b/src/lib/installed-app.test.ts
@@
+import { installedWalletLaunch } from "./installed-app-launch";
@@
+    start_url: string;
+    scope: string;
@@
+  it("opens the wallet when the Home Screen icon is tapped", () => {
+    const m = manifest();
+    expect(m.start_url).toBe("/wallet");
+    expect(m.scope).toBe("/");
+  });
+
@@
+describe("existing installed icons with the old homepage start URL", () => {
+  it("opens the wallet on the initial standalone homepage launch", () => {
+    expect(installedWalletLaunch("https://wallet.example/", "https://wallet.example/", true)).toBe("/wallet");
+  });
+
+  it("does not redirect an ordinary browser homepage visit", () => {
+    expect(installedWalletLaunch("https://wallet.example/", "https://wallet.example/", false)).toBeNull();
+  });
+
+  it("does not redirect an installed app already opening the wallet", () => {
+    expect(installedWalletLaunch("https://wallet.example/wallet", "https://wallet.example/wallet", true)).toBeNull();
+  });
+
+  it("keeps an in-app link to the public homepage on the homepage", () => {
+    expect(installedWalletLaunch("https://wallet.example/", "https://wallet.example/wallet", true)).toBeNull();
+  });
+
+  it("does not redirect again after the old icon's launch was handled", () => {
+    expect(installedWalletLaunch("https://wallet.example/", "https://wallet.example/", true, true)).toBeNull();
+  });
+
+  it("does not follow a cross-origin navigation entry", () => {
+    expect(installedWalletLaunch("https://wallet.example/", "https://other.example/", true)).toBeNull();
+  });
+});
```
