import { describe, expect, it } from "vitest";
import { deriveTxcAddress } from "@/lib/wallet";
import { derivePrivateKey } from "@/lib/wallet/sign";
import { signTxcMessage } from "@/lib/wallet/txc-message";
import { BANK_TOPUP_VISIBLE } from "./bridge-presentation";
import { receivingMessage } from "./tsd-receiving";
import { DEPOSIT_KEEP_MS, acceptDeposit, feeLabel, forgetDeposit, keepDeposit, keptDeposit, networksLabel } from "./usdc-deposit";
import { checkApproval } from "./usdc-deposit.server";

const wallet = "TnrA8dWd4eYZekRVHXZjmwMznEDsVGdpsg";
const dep = `0x${"a".repeat(40)}`;
const ready = { ok: true, destination: wallet, depositAddress: dep, rails: ["base", "ethereum"], minUsd: 10, maxUsd: 500, feeBps: 100 };

describe("USDC address on the Top up screen", () => {
  it("keeps Bridge Topup hidden", () => {
    expect(BANK_TOPUP_VISIBLE).toBe(false);
  });
  it("shows an address only for the wallet it was issued to", () => {
    expect(acceptDeposit(ready, wallet)?.depositAddress).toBe(dep);
    expect(acceptDeposit(ready, "TsYrDA625Z5HF6d2xrDJzw6TTnoE3WQoXX")).toBeNull();
    expect(acceptDeposit(ready, null)).toBeNull();
  });
  it("shows nothing for an incomplete or malformed reply", () => {
    expect(acceptDeposit({ ...ready, depositAddress: "0x123" }, wallet)).toBeNull();
    expect(acceptDeposit({ ...ready, rails: [] }, wallet)).toBeNull();
    expect(acceptDeposit({ ...ready, rails: ["solana"] }, wallet)).toBeNull();
    expect(acceptDeposit({ ...ready, minUsd: 0 }, wallet)).toBeNull();
    expect(acceptDeposit({ ...ready, maxUsd: 5 }, wallet)).toBeNull();
    expect(acceptDeposit({ ...ready, feeBps: 1.5 }, wallet)).toBeNull();
    expect(acceptDeposit(null, wallet)).toBeNull();
  });
  it("names only the networks TSD offers", () => {
    expect(networksLabel(acceptDeposit(ready, wallet)!.rails)).toBe("Ethereum or Base");
    expect(networksLabel(["base"])).toBe("Base");
    expect(feeLabel(100)).toBe("1% fee");
    expect(feeLabel(25)).toBe("0.25% fee");
    expect(feeLabel(0)).toBe("No fee");
  });
  it("remembers an address briefly, in memory, for the same wallet only", () => {
    forgetDeposit();
    const d = acceptDeposit(ready, wallet)!;
    keepDeposit(d, 1_000);
    expect(keptDeposit(wallet, 2_000)).toEqual(d);
    expect(keptDeposit("TsYrDA625Z5HF6d2xrDJzw6TTnoE3WQoXX", 2_000)).toBeNull();
    expect(keptDeposit(wallet, 1_000 + DEPOSIT_KEEP_MS + 1)).toBeNull();
    forgetDeposit();
    expect(keptDeposit(wallet, 2_000)).toBeNull();
  });
});

describe("receiving-only approval check", () => {
  const mnemonic = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
  const destination = deriveTxcAddress(mnemonic);
  const now = Date.parse("2026-12-10T18:00:00.000Z");
  const issuedAt = new Date(now - 5_000).toISOString();
  const nonce = "abc12345";
  const signature = signTxcMessage(derivePrivateKey(mnemonic), receivingMessage(destination, nonce, issuedAt));
  const body = (o: object) => JSON.stringify({ destination, nonce, issuedAt, signature, ...o });

  it("accepts a fresh approval signed by the destination wallet", () => {
    const a = checkApproval(body({}), now);
    expect("reason" in a).toBe(false);
    if (!("reason" in a)) expect(a.message).toBe(receivingMessage(destination, nonce, issuedAt));
  });
  it("refuses an approval for a wallet that did not sign it", () => {
    expect(checkApproval(body({ destination: wallet }), now)).toEqual({ reason: "Your wallet's approval didn't check out. Try again." });
    expect(checkApproval(body({ nonce: "zzz99999" }), now)).toEqual({ reason: "Your wallet's approval didn't check out. Try again." });
  });
  it("refuses an old or future-dated approval", () => {
    expect(checkApproval(body({}), now + 6 * 60_000)).toEqual({ reason: "That approval expired. Try again." });
    expect(checkApproval(body({}), now - 2 * 60_000)).toEqual({ reason: "That approval expired. Try again." });
  });
  it("refuses an incomplete request", () => {
    expect(checkApproval("{}", now)).toEqual({ reason: "That approval wasn't complete. Try again." });
    expect(checkApproval("not json", now)).toEqual({ reason: "That approval wasn't complete. Try again." });
  });
});
