import { describe, it, expect, vi, afterEach } from "vitest";
import {
  interpretClaim,
  claimHeaders,
  purchaseLabel,
  SHOPPER_DAILY_POP_CAP,
  STALLED_AWARD_MS,
  stalledAwardPlan,
} from "./pop-claim.server";

const NOW = Date.parse("2026-11-26T03:20:00Z");
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const row = (over: Record<string, unknown> = {}) => ({
  id: "a1",
  status: "pending",
  tx_hash: null,
  created_at: ago(20 * 60 * 1000),
  source_id: "inv1",
  ...over,
});

describe("stalled reward recovery", () => {
  it("an award stuck pending with no transaction is put back in line", () => {
    expect(stalledAwardPlan([row()], NOW)).toEqual([{ awardId: "a1", invoiceId: "inv1" }]);
  });
  it("a mint still in flight is left alone", () => {
    expect(stalledAwardPlan([row({ created_at: ago(2 * 60 * 1000) })], NOW)).toEqual([]);
  });
  it("an award whose transaction was written is not re-sent", () => {
    expect(stalledAwardPlan([row({ tx_hash: "ff".repeat(32) })], NOW)).toEqual([]);
  });
  it("a sent award is not re-sent", () => {
    expect(stalledAwardPlan([row({ status: "sent" })], NOW)).toEqual([]);
  });
  it("recovery waits longer than a mint takes", () => expect(STALLED_AWARD_MS).toBeGreaterThanOrEqual(600_000));
});
afterEach(() => vi.unstubAllEnvs());

describe("NectarPay POP claims", () => {
  it("eligible sale sends the POP NectarPay says (69 for $68.75)", () => {
    const d = interpretClaim(200, { status: "eligible", pop: 69, invoice_id: "inv1", sale_usd: 68.75 });
    expect(d).toMatchObject({ kind: "eligible", pop: 69, invoiceId: "inv1" });
  });
  it("not confirmed yet or unknown txid is retried", () => {
    expect(interpretClaim(202, { status: "not_ready" }).kind).toBe("retry");
    expect(interpretClaim(404, null).kind).toBe("retry");
  });
  it("held waits, denied never pays", () => {
    expect(interpretClaim(200, { status: "held", reason: "new_store", release_at: "2026-11-10T00:00:00Z" }).kind).toBe("held");
    expect(interpretClaim(200, { status: "denied", reason: "own_store" })).toEqual({ kind: "denied", reason: "own_store" });
    expect(interpretClaim(409, { error: "already_claimed" })).toEqual({ kind: "denied", reason: "already_claimed" });
  });
  it("eligible with zero POP pays nothing", () => {
    expect(interpretClaim(200, { status: "eligible", pop: 0, invoice_id: "x" }).kind).toBe("denied");
  });
  it("our per-shopper cap is 1,000 POP a day", () => expect(SHOPPER_DAILY_POP_CAP).toBe(1000));
  it("a store sale reads as 'Purchase @ <store>' in point history", () => {
    expect(purchaseLabel("honest.money")).toBe("Purchase @ honest.money");
  });
  it("a sale with no store name still says what it was", () => {
    expect(purchaseLabel(null)).toBe("NectarPay purchase");
    expect(purchaseLabel("   ")).toBe("NectarPay purchase");
  });
  it("signs timestamp.body with HMAC-SHA256", async () => {
    vi.stubEnv("NECTARPAY_PARTNER_ID", "11111111-1111-4111-8111-111111111111");
    const h = await claimHeaders("k", "{}", 100);
    expect(h["X-HME-Timestamp"]).toBe("100");
    expect(h["X-HME-Signature"]).toMatch(/^[0-9a-f]{64}$/);
    expect(h["X-HME-Partner"]).toBe("11111111-1111-4111-8111-111111111111");
  });
  it("never falls back to NectarPay's default wallet when this partner id is missing", async () => {
    vi.stubEnv("NECTARPAY_PARTNER_ID", "");
    await expect(claimHeaders("test-only-key", "{}")).rejects.toThrow("partner ID");
  });
});
