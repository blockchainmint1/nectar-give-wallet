import { describe, expect, it } from "vitest";
import { deriveTxcAddress } from "@/lib/wallet";
import { ownerEnvelope } from "@/lib/wallet/nfc-cards";
import { verifyTxcMessage } from "@/lib/wallet/txc-message";
import { usdcEnvelope } from "./usdc-envelope";
import { usdcDepositAllowed } from "./bridge.server";
import { checkApproval } from "./usdc-deposit.server";
import { receivingMessage } from "./tsd-receiving";
import { derivePrivateKey } from "@/lib/wallet/sign";
import { signTxcMessage } from "@/lib/wallet/txc-message";

const PHRASE = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";

describe("USDC approval uses the main wallet address", () => {
  it("refuses a different destination even when its own receiving proof is valid", () => {
    const destination = deriveTxcAddress(PHRASE);
    const issuedAt = new Date().toISOString();
    const nonce = "test-nonce-12345";
    const signature = signTxcMessage(derivePrivateKey(PHRASE), receivingMessage(destination, nonce, issuedAt));
    const body = JSON.stringify({ destination, issuedAt, nonce, signature });
    expect(checkApproval(body, Date.now(), destination)).toHaveProperty("destination", destination);
    expect(checkApproval(body, Date.now(), ownerEnvelope(PHRASE, "list", {}).owner)).toEqual({ reason: "The approved wallet must receive this top-up." });
  });
  it.each(["usdc-deposit-nonce", "usdc-deposit"] as const)("signs %s as the receiving wallet and reaches its exact approval entry", async (action) => {
    const main = deriveTxcAddress(PHRASE);
    const env = usdcEnvelope(PHRASE, action, {});
    expect(env.owner).toBe(main);
    expect(env.owner).not.toBe(ownerEnvelope(PHRASE, "list", {}).owner);
    expect(verifyTxcMessage(main, `cp-card|${action}|${env.ts}|${env.body}`, env.sig)).toBe(true);
    const db = { from: () => ({ select: () => ({ eq: (_column: string, owner: string) => ({ maybeSingle: async () => ({ data: owner === main ? { owner_address: main } : null }) }) }) }) };
    expect(await usdcDepositAllowed(db as never, env.owner, true)).toBe(true);
    expect(await usdcDepositAllowed(db as never, ownerEnvelope(PHRASE, "list", {}).owner, true)).toBe(false);
    expect(usdcEnvelope(PHRASE, action, {}).sig).not.toBe(env.sig);
  });
});