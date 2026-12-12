// The wallet's own USDC landing address at TSD Bridge, with no Bridge bank
// account and no member login. Every call is signed by the wallet's owner key
// and is single-use; verified receiving details are saved for repeat visits.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { USDC_PILOT_MESSAGE } from "./usdc-deposit";

const Addr = z.string().regex(/^T[1-9A-HJ-NP-Za-km-z]{25,40}$/);
const Envelope = z.object({
  owner: Addr, ts: z.number().int(),
  action: z.enum(["usdc-deposit-nonce", "usdc-deposit"]),
  body: z.string().max(600), sig: z.string().min(40).max(200),
});

/** One-time nonce from TSD Bridge for the wallet's receiving-only approval. */
export const usdcDepositNonce = createServerFn({ method: "POST" })
  .inputValidator((d) => Envelope.parse(d))
  .handler(async ({ data }) => {
    const { openEnvelope, usdcDepositAllowed } = await import("./bridge.server");
    const sb = await openEnvelope(data, "usdc-deposit-nonce");
    if (!(await usdcDepositAllowed(sb, data.owner))) return { reason: USDC_PILOT_MESSAGE, approved: false as const };
    const { readUsdcRecord, savedOrNonce } = await import("./usdc-record.server");
    const { getReceivingNonce } = await import("./tsd-receiving.server");
    const n = await savedOrNonce(() => readUsdcRecord(sb, data.owner), getReceivingNonce);
    return "nonce" in n ? { ...n, now: Date.now() } : n;
  });

/** Register the wallet's own address with TSD Bridge and hand back the landing
 *  address only from a fully validated "ready" reply for that same wallet. */
export const usdcDepositAddress = createServerFn({ method: "POST" })
  .inputValidator((d) => Envelope.parse(d))
  .handler(async ({ data }) => {
    const { openEnvelope, usdcDepositAllowed } = await import("./bridge.server");
    const sb = await openEnvelope(data, "usdc-deposit");
    if (!(await usdcDepositAllowed(sb, data.owner))) return { ok: false as const, reason: USDC_PILOT_MESSAGE, approved: false as const };
    const { readUsdcRecord, saveUsdcRecord } = await import("./usdc-record.server");
    const saved = await readUsdcRecord(sb, data.owner);
    if (saved) return { ok: true as const, ...saved };
    const { checkApproval } = await import("./usdc-deposit.server");
    const a = checkApproval(data.body, Date.now(), data.owner);
    if ("reason" in a) return { ok: false as const, reason: a.reason };
    const { registerReceiving } = await import("./tsd-receiving.server");
    const reg = await registerReceiving(a);
    if (!reg.ok) return { ok: false as const, reason: reg.reason };
    const deposit = await saveUsdcRecord(sb, data.owner, { destination: a.destination, ...reg });
    return { ok: true as const, ...deposit };
  });
