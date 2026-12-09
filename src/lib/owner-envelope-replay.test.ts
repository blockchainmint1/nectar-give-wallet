import { describe, it, expect, vi, beforeEach } from "vitest";
import { generateMnemonic } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import { ownerEnvelope } from "./wallet/nfc-cards";

// Stand-in for the used-signature table: one row per signature, like its primary key.
const used = new Set<string>();
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({
      insert: async ({ sig }: { sig: string }) => {
        if (used.has(sig)) return { error: { code: "23505" } };
        used.add(sig);
        return { error: null };
      },
      delete: () => ({ lt: async () => ({ error: null }) }),
    }),
  },
}));

describe("owner requests are single use", () => {
  const m = generateMnemonic(wordlist);
  beforeEach(() => used.clear());

  it("a card request sent a second time is refused", async () => {
    const { openEnvelope } = await import("./bridge/bridge.server");
    const env = ownerEnvelope(m, "list", {});
    await expect(openEnvelope(env, "list")).resolves.toBeDefined();
    await expect(openEnvelope(env, "list")).rejects.toThrow("already used");
  });

  it("a Give-cause request sent a second time is refused, and a fresh one still works", async () => {
    const { openEnvelope } = await import("./bridge/bridge.server");
    const env = ownerEnvelope(m, "give-get", {});
    await openEnvelope(env, "give-get");
    await expect(openEnvelope(env, "give-get")).rejects.toThrow("already used");
    await expect(openEnvelope(ownerEnvelope(m, "give-get", {}), "give-get")).resolves.toBeDefined();
  });
});
