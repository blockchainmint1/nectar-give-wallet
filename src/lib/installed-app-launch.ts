/**
 * Existing Home Screen icons can retain the old `/` start URL. Redirect only
 * that initial installed-app launch; ordinary browser visits and in-app links
 * to the public homepage must remain available.
 */
export function installedWalletLaunch(
  currentHref: string,
  initialHref: string | undefined,
  standalone: boolean,
  launchAlreadyChecked = false,
): "/wallet" | null {
  if (!standalone || launchAlreadyChecked) return null;
  try {
    const current = new URL(currentHref);
    const initial = new URL(initialHref ?? currentHref, current.origin);
    if (current.origin !== initial.origin) return null;
    if (current.pathname !== "/" || initial.pathname !== "/") return null;
    return "/wallet";
  } catch {
    return null;
  }
}
