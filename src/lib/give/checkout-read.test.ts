import { describe, expect, it, vi } from "vitest";
import { readCheckoutGive } from "./checkout-read";

const signed = { signed_payload: "test-only", signer: "test-only", signature: "test-only" };

describe("checkout Give reads", () => {
  it("starts the cause lookup before the saved-choice lookup finishes", async () => {
    let finish: ((value: { code: string | null }) => void) | undefined;
    const causes = vi.fn(async () => signed);
    const pending = readCheckoutGive(() => new Promise((resolve) => { finish = resolve; }), causes, null);
    expect(causes).toHaveBeenCalledOnce();
    if (!finish) throw new Error("Recipient read did not start");
    finish({ code: "MONS" });
    expect(await pending).toEqual({ code: "MONS", savedChoice: true, signed });
  });
  it("uses the server's saved Monson selection rather than a stale phone selection", async () => {
    const result = await readCheckoutGive(async () => ({ code: "Tni4twubgTnpAWSTuKGgNqMj83dEF1yh6L" }), async () => signed, "CCV");
    expect(result.code).toBe("Tni4twubgTnpAWSTuKGgNqMj83dEF1yh6L");
  });
  it("does not resurrect a choice the owner turned off", async () => {
    expect((await readCheckoutGive(async () => ({ code: null }), async () => signed, "CCV")).code).toBeNull();
  });
  it("never supplies a cause list when its fresh read fails", async () => {
    const result = await readCheckoutGive(async () => ({ code: "MONS" }), async () => { throw new Error("Unavailable"); }, null);
    expect(result.signed).toBeNull();
  });
});