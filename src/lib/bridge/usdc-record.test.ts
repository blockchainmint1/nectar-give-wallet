import { describe, expect, it, vi } from "vitest";
import { TOO_MANY, TSD_ATTEMPTS_PER_MINUTE, tsdAttemptRefusal, DAY_FULL, NEW_WALLETS_PER_DAY, NEW_WALLETS_PER_MINUTE, newWalletRefusal, checksumAddress, readUsdcState, recheckUsdcRecord, saveUsdcRecord, savedOrNonce, RECHECK_MS, RETRY_AFTER_FAILED_MS } from "./usdc-record.server";

const owner = "TZZCuca5ntPVCJL5ryTjh465Jvw5vHxsVd";
const NOW = Date.parse("2026-12-12T12:00:00Z");
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const lower = `0x${"a".repeat(40)}`;
const address = checksumAddress(lower);
const deposit = { destination: owner, depositAddress: address, rails: ["base" as const], minUsd: 10, maxUsd: 100000, feeBps: 0 };
type Row = { owner_address: string; deposit_address: string; rails: string[]; min_usd: number; max_usd: number; fee_bps: number; enabled: boolean; checked_at: string | null; check_failed_at: string | null };
const row: Row = { owner_address: owner, deposit_address: lower, rails: ["base"], min_usd: 10, max_usd: 100000, fee_bps: 0, enabled: true, checked_at: ago(60_000), check_failed_at: null };
const ready = { ok: true as const, depositAddress: address, rail: "base" as const, rails: ["base" as const], minUsd: 10, maxUsd: 100000, feeBps: 0 };

function db(initial: Row | null = null, failed = false) {
  const state = { stored: initial, updates: [] as Partial<Row>[] };
  const err = failed ? { code: "08006" } : null;
  const from = vi.fn(() => ({
    select: () => ({ eq: (_key: string, wallet: string) => ({ maybeSingle: async () => ({ data: state.stored?.owner_address === wallet ? state.stored : null, error: err }) }) }),
    upsert: vi.fn(async (value: Partial<Row>) => { if (!failed && !state.stored) state.stored = { ...row, ...value, enabled: true, check_failed_at: null }; return { error: err }; }),
    update: (value: Partial<Row>) => {
      let match = true;
      const q = {
        eq: (key: keyof Row, v: unknown) => { if (state.stored?.[key] !== v) match = false; return q; },
        not: (key: keyof Row) => { if (state.stored?.[key] == null) match = false; return q; },
        select: async () => {
          if (failed) return { data: null, error: err };
          if (!match || !state.stored) return { data: [], error: null };
          if ("deposit_address" in value || "owner_address" in value) throw new Error("address must never be updated");
          state.stored = { ...state.stored, ...value }; state.updates.push(value);
          return { data: [{ owner_address: owner }], error: null };
        },
      };
      return q;
    },
  }));
  return { from, state };
}
const nonce = () => vi.fn(async () => ({ nonce: "new-nonce" }));

describe("permanent verified USDC receiving address", () => {
  it("writes EIP-55 capitals for a stored lower-case address", () => {
    expect(checksumAddress("0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed")).toBe("0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed");
    expect(checksumAddress("0xFB6916095CA1DF60BB79CE92CE3EA74C37C5D359")).toBe("0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359");
  });
  it("saves verified details and shows them later the same day without TSD", async () => {
    const sb = db();
    expect(await saveUsdcRecord(sb as never, owner, { ...deposit, depositAddress: lower }, NOW)).toEqual(deposit);
    const n = nonce();
    expect(await savedOrNonce(await readUsdcState(sb as never, owner, NOW + 60_000), n)).toEqual({ deposit });
    expect(n).not.toHaveBeenCalled();
  });
  it("asks TSD when no record exists", async () => {
    const n = nonce();
    expect(await savedOrNonce(await readUsdcState(db() as never, owner, NOW), n)).toEqual({ nonce: "new-nonce" });
    expect(n).toHaveBeenCalledTimes(1);
  });
  it("asks TSD again once the last confirmation is a day old, or was never recorded", async () => {
    for (const checked_at of [ago(RECHECK_MS), null, new Date(NOW + 60_000).toISOString()]) {
      const n = nonce();
      const state = await readUsdcState(db({ ...row, checked_at }) as never, owner, NOW);
      expect(state.kind).toBe("stale");
      expect(await savedOrNonce(state, n)).toEqual({ nonce: "new-nonce" });
    }
    expect((await readUsdcState(db({ ...row, checked_at: ago(RECHECK_MS - 1000) }) as never, owner, NOW)).kind).toBe("fresh");
  });
  it("never gives another wallet this wallet's saved address", async () => {
    expect(await readUsdcState(db(row) as never, "another-wallet", NOW)).toEqual({ kind: "none" });
  });
  it("never saves a client-supplied mismatched or malformed reply", async () => {
    const sb = db();
    await expect(saveUsdcRecord(sb as never, owner, { ...deposit, destination: "another-wallet" })).rejects.toThrow("Nothing was saved");
    await expect(saveUsdcRecord(sb as never, owner, { ...deposit, depositAddress: "0x123" })).rejects.toThrow("Nothing was saved");
    expect(sb.from).not.toHaveBeenCalled();
  });
  it("does not re-point a permanent address on a conflicting registration", async () => {
    const sb = db(row);
    await expect(saveUsdcRecord(sb as never, owner, { ...deposit, depositAddress: `0x${"b".repeat(40)}` }, NOW)).rejects.toThrow("details changed");
    expect(sb.state.stored?.deposit_address).toBe(lower);
  });
  it("allows identical concurrent registration without replacing the record", async () => {
    expect(await saveUsdcRecord(db(row) as never, owner, deposit, NOW)).toEqual(deposit);
  });
  it("a pause set by hand, a corrupt record or a storage failure shows a reason and never asks TSD", async () => {
    const n = nonce();
    for (const sb of [db({ ...row, enabled: false }), db({ ...row, enabled: false, checked_at: null }), db({ ...row, rails: [] })]) {
      const r = await savedOrNonce(await readUsdcState(sb as never, owner, NOW), n);
      expect(r).toMatchObject({ paused: true });
      expect("reason" in r && r.reason).toContain("Don't send funds");
    }
    expect(await savedOrNonce(await readUsdcState(db(null, true) as never, owner, NOW), n)).toMatchObject({ paused: false });
    await expect(saveUsdcRecord(db(null, true) as never, owner, deposit, NOW)).rejects.toThrow("save");
    expect(n).not.toHaveBeenCalled();
  });
});

describe("daily re-check of a saved USDC address", () => {
  const stale = { ...row, checked_at: ago(RECHECK_MS + 1) };
  it("a matching answer refreshes limits, fee and networks but never the address", async () => {
    const sb = db(stale);
    const r = await recheckUsdcRecord(sb as never, owner, { deposit, paused: false }, { ...ready, depositAddress: lower.toUpperCase().replace("0X", "0x"), rails: ["base", "ethereum"], minUsd: 25, maxUsd: 5000, feeBps: 50 }, NOW);
    expect(r).toEqual({ ok: true, deposit: { ...deposit, rails: ["ethereum", "base"], minUsd: 25, maxUsd: 5000, feeBps: 50 } });
    expect(sb.state.stored).toMatchObject({ deposit_address: lower, min_usd: 25, max_usd: 5000, fee_bps: 50, enabled: true, checked_at: new Date(NOW).toISOString() });
    expect((await readUsdcState(sb as never, owner, NOW + 1000)).kind).toBe("fresh");
  });
  it("a different address pauses the wallet and shows Don't send funds", async () => {
    const sb = db(stale);
    const r = await recheckUsdcRecord(sb as never, owner, { deposit, paused: false }, { ...ready, depositAddress: `0x${"b".repeat(40)}` }, NOW);
    expect(r).toMatchObject({ ok: false, paused: true });
    expect(!r.ok && r.reason).toContain("Don't send funds");
    expect(sb.state.stored).toMatchObject({ enabled: false, deposit_address: lower, check_failed_at: new Date(NOW).toISOString() });
    expect(await readUsdcState(sb as never, owner, NOW + 1000)).toMatchObject({ kind: "blocked", paused: true });
  });
  it("partner-disabled, not-ready and unverifiable answers pause the wallet", async () => {
    for (const code of ["partner_disabled", "unavailable", "binding_conflict", "unverified", "http_404"]) {
      const sb = db(stale);
      expect(await recheckUsdcRecord(sb as never, owner, { deposit, paused: false }, { ok: false, reason: "x", code }, NOW)).toMatchObject({ ok: false, paused: true });
      expect(sb.state.stored?.enabled).toBe(false);
    }
  });
  it("no answer or a rate limit shows no address and changes nothing", async () => {
    for (const code of ["rate_limited", "http_500", "partner_auth", undefined]) {
      const sb = db(stale);
      const r = await recheckUsdcRecord(sb as never, owner, { deposit, paused: false }, code ? { ok: false, reason: "x", code } : { ok: false, reason: "x" }, NOW);
      expect(r).toMatchObject({ ok: false, paused: false });
      expect(!r.ok && r.reason).toContain("Don't send funds");
      expect(sb.state.updates).toEqual([]);
    }
  });
  it("a re-check pause is tried again after an hour and lifted only by a matching answer", async () => {
    const failed = { ...stale, enabled: false, check_failed_at: ago(RETRY_AFTER_FAILED_MS - 1000) };
    expect((await readUsdcState(db(failed) as never, owner, NOW)).kind).toBe("blocked");
    const sb = db({ ...failed, check_failed_at: ago(RETRY_AFTER_FAILED_MS) });
    const state = await readUsdcState(sb as never, owner, NOW);
    expect(state).toMatchObject({ kind: "stale", paused: true });
    expect(await recheckUsdcRecord(sb as never, owner, { deposit, paused: true }, ready, NOW)).toMatchObject({ ok: true });
    expect(sb.state.stored).toMatchObject({ enabled: true, check_failed_at: null });
  });
  it("a pause set by hand is never lifted by a re-check", async () => {
    const sb = db({ ...stale, enabled: false });
    expect(await recheckUsdcRecord(sb as never, owner, { deposit, paused: false }, ready, NOW)).toMatchObject({ ok: false, paused: true });
    expect(await recheckUsdcRecord(sb as never, owner, { deposit, paused: true }, ready, NOW)).toMatchObject({ ok: false, paused: true });
    expect(sb.state.stored?.enabled).toBe(false);
  });
  it("shows no address when the confirmation cannot be saved", async () => {
    expect(await recheckUsdcRecord(db(stale, true) as never, owner, { deposit, paused: false }, ready, NOW)).toMatchObject({ ok: false, paused: false });
  });
});

describe("daily ceiling on brand-new USDC wallets", () => {
  const slots = (data: unknown, error: unknown = null) => ({ rpc: vi.fn(async () => ({ data, error })) });
  it("uses TSD's accepted number: 100 new wallets a day", () => {
    expect(NEW_WALLETS_PER_DAY).toBe(100);
    expect(NEW_WALLETS_PER_MINUTE * 2).toBeLessThanOrEqual(20);
  });
  it("lets a new wallet through only on a clear ok, asking with the fixed limits", async () => {
    const sb = slots("ok");
    expect(await newWalletRefusal(sb as never, owner, { kind: "none" })).toBeNull();
    expect(sb.rpc).toHaveBeenCalledWith("claim_usdc_registration_slot", { p_owner: owner, p_daily: 100, p_minute: NEW_WALLETS_PER_MINUTE });
  });
  it("stops a new wallet with no retry once the day is full", async () => {
    expect(await newWalletRefusal(slots("day_full") as never, owner, { kind: "none" })).toEqual({ reason: DAY_FULL, paused: true });
  });
  it("stops, with a retry, when busy, refused, unanswered or failing", async () => {
    for (const sb of [slots("busy"), slots("refused"), slots(null), slots("ok", { code: "08006" })]) {
      const r = await newWalletRefusal(sb as never, owner, { kind: "none" });
      expect(r?.paused).toBe(false);
      expect(r?.reason).toMatch(/Try again/);
    }
  });
  it("never uses a place for a wallet that already has a saved address", async () => {
    const sb = slots("day_full");
    for (const state of [{ kind: "fresh" as const, deposit }, { kind: "stale" as const, deposit, paused: false }, { kind: "blocked" as const, reason: "x", paused: true }]) {
      expect(await newWalletRefusal(sb as never, owner, state)).toBeNull();
    }
    expect(sb.rpc).not.toHaveBeenCalled();
  });
});

describe("limiter in front of TSD's shared allowance", () => {
  const sb = (data: unknown, error: unknown = null) => ({ rpc: vi.fn(async () => ({ data, error })) });
  it("stays under TSD's 20 requests a minute even when registrations run late", () => {
    expect(TSD_ATTEMPTS_PER_MINUTE * 3).toBeLessThan(20);
  });
  it("lets an attempt through only on a clear ok", async () => {
    const ok = sb("ok");
    expect(await tsdAttemptRefusal(ok as never, owner, "nonce")).toBeNull();
    expect(ok.rpc).toHaveBeenCalledWith("claim_usdc_tsd_attempt", { p_owner: owner, p_step: "nonce", p_global: TSD_ATTEMPTS_PER_MINUTE });
    expect(await tsdAttemptRefusal(sb("ok") as never, owner, "register")).toBeNull();
  });
  it("answers Too many tries, with a retry, for wait, busy, refused, no answer or a failure", async () => {
    for (const db of [sb("wait"), sb("busy"), sb("refused"), sb(null), sb("ok", { code: "08006" })]) {
      expect(await tsdAttemptRefusal(db as never, owner, "nonce")).toEqual({ reason: TOO_MANY, paused: false });
    }
  });
});
