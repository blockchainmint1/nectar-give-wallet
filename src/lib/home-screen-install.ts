export type BrowserInstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};

/** Browsers own installation; absent or unusable prompts must show instructions. */
export async function tryBrowserInstall(event: BrowserInstallEvent | null): Promise<"accepted" | "dismissed" | "instructions"> {
  if (!event) return "instructions";
  try {
    await event.prompt();
    const choice = await event.userChoice;
    return choice.outcome === "accepted" ? "accepted" : "dismissed";
  } catch {
    return "instructions";
  }
}