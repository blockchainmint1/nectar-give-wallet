// The wallet's own USDC landing address at TSD Bridge, with no Bridge bank
// account and no member login. Every call is signed by the wallet's owner key
// and is single-use; verified receiving details are saved for repeat visits
// and confirmed with TSD again at least once a day before they are shown.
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
    const { readUsdcState, savedOrNonce, newWalletRefusal, tsdAttemptRefusal } = await import("./usdc-record.server");
    const { getReceivingNonce } = await import("./tsd-receiving.server");
    const state = await readUsdcState(sb, data.owner);
    const full = await newWalletRefusal(sb, data.owner, state);
    if (full) return full;
    if (state.kind === "none" || state.kind === "stale") {
      const wait = await tsdAttemptRefusal(sb, data.owner, "nonce");
      if (wait) return wait;
    }
    const n = await savedOrNonce(state, getReceivingNonce);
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
    const { readUsdcState, saveUsdcRecord, recheckUsdcRecord, newWalletRefusal, tsdAttemptRefusal } = await import("./usdc-record.server");
    const state = await readUsdcState(sb, data.owner);
    if (state.kind === "fresh") return { ok: true as const, ...state.deposit };
    if (state.kind === "blocked") return { ok: false as const, reason: state.reason, paused: state.paused };
    const full = await newWalletRefusal(sb, data.owner, state);
    if (full) return { ok: false as const, ...full };
    const { checkApproval } = await import("./usdc-deposit.server");
    const a = checkApproval(data.body, Date.now(), data.owner);
    if ("reason" in a) return { ok: false as const, reason: a.reason };
    const wait = await tsdAttemptRefusal(sb, data.owner, "register");
    if (wait) return { ok: false as const, ...wait };
    const { registerReceiving } = await import("./tsd-receiving.server");
    const reg = await registerReceiving(a);
    if (state.kind === "stale") {
      // Daily re-check: TSD returns the existing binding for a repeat registration.
      const r = await recheckUsdcRecord(sb, data.owner, state, reg);
      return r.ok ? { ok: true as const, ...r.deposit } : { ok: false as const, reason: r.reason, paused: r.paused };
    }
    if (!reg.ok) return { ok: false as const, reason: reg.reason };
    try {
      const deposit = await saveUsdcRecord(sb, data.owner, { destination: a.destination, ...reg });
      return { ok: true as const, ...deposit };
    } catch (e) {
      // Our own fixed wording only; shown instead of a generic retry.
      return { ok: false as const, reason: e instanceof Error ? e.message : "Couldn't save your USDC address. Don't send funds.", paused: true };
    }
  });
