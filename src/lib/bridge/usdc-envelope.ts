import { deriveTxcAddress } from "@/lib/wallet";
import { derivePrivateKey } from "@/lib/wallet/sign";
import { signTxcMessage } from "@/lib/wallet/txc-message";

/** USDC pilot approvals identify the main receiving wallet, not its card-settings key. */
export function usdcEnvelope(mnemonic: string, action: "usdc-deposit-nonce" | "usdc-deposit", body: object) {
  const owner = deriveTxcAddress(mnemonic);
  const ts = Math.floor(Date.now() / 1000);
  const b = JSON.stringify({ ...body, n: crypto.randomUUID() });
  const key = derivePrivateKey(mnemonic);
  try {
    const sig = signTxcMessage(key, `cp-card|${action}|${ts}|${b}`);
    return { owner, ts, action, body: b, sig };
  } finally { key.fill(0); }
}