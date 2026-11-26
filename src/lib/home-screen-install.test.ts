import { describe, expect, it, vi } from "vitest";
import { tryBrowserInstall, type BrowserInstallEvent } from "./home-screen-install";

function event(outcome: string): BrowserInstallEvent {
  return Object.assign(new Event("beforeinstallprompt"), { prompt: vi.fn(async () => {}), userChoice: Promise.resolve({ outcome }) });
}

describe("home-screen installation action", () => {
  it("opens the browser prompt when offered", async () => {
    const e = event("accepted");
    expect(await tryBrowserInstall(e)).toBe("accepted");
    expect(e.prompt).toHaveBeenCalledOnce();
  });
  it("shows manual instructions when the browser offers no install prompt", async () => {
    expect(await tryBrowserInstall(null)).toBe("instructions");
  });
  it("shows instructions if the browser prompt fails", async () => {
    const e = event("accepted");
    e.prompt = vi.fn(async () => { throw new Error("Unavailable"); });
    expect(await tryBrowserInstall(e)).toBe("instructions");
  });
  it("respects a declined browser prompt", async () => {
    expect(await tryBrowserInstall(event("dismissed"))).toBe("dismissed");
  });
});
