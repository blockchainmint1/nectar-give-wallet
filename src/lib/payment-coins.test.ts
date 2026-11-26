import { describe, expect, it, vi } from "vitest";
import { selectPaymentCoins } from "./payment-coins";

const coins = Array.from({ length: 100 }, (_, i) => ({ txid: String(i).padStart(64, "0"), vout: 0, value: 100_000 }));
describe("payment input selection", () => {
  it("checks just the one sufficient input, not all 100 unrelated coins", async () => {
    const check = vi.fn(async () => true);
    const selected = await selectPaymentCoins(coins, (total) => total >= 50_000, check);
    expect(selected).toEqual(coins.slice(0, 1));
    expect(check).toHaveBeenCalledTimes(1);
  });
  it("rejects a spent first choice and verifies its replacement", async () => {
    const check = vi.fn(async (txid: string) => txid !== coins[0]?.txid);
    const selected = await selectPaymentCoins(coins, (total) => total >= 50_000, check);
    expect(selected).toEqual(coins.slice(1, 2));
    expect(check).toHaveBeenCalledTimes(2);
  });
  it("covers the fee for every additional input and checks them all", async () => {
    const check = vi.fn(async () => true);
    const selected = await selectPaymentCoins(coins, (total, count) => total >= 150_000 + 30_000 * count, check);
    expect(selected).toEqual(coins.slice(0, 3));
    expect(check).toHaveBeenCalledTimes(3);
  });
  it("never returns a spent coin even when no replacement is available", async () => {
    expect(await selectPaymentCoins(coins.slice(0, 2), (total) => total >= 50_000, async () => false)).toEqual([]);
  });
});