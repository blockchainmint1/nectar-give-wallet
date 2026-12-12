import { describe, expect, it, vi } from "vitest";
import { readUsdcRecord, saveUsdcRecord, savedOrNonce } from "./usdc-record.server";

const owner = "TZZCuca5ntPVCJL5ryTjh465Jvw5vHxsVd";
const deposit = { destination: owner, depositAddress: `0x${"a".repeat(40)}`, rails: ["base" as const], minUsd: 10, maxUsd: 100000, feeBps: 0 };
const row = { owner_address: owner, deposit_address: deposit.depositAddress, rails: deposit.rails, min_usd: 10, max_usd: 100000, fee_bps: 0, enabled: true };
function db(initial: typeof row | null = null, failed = false) {
  let stored = initial;
  const from = vi.fn(() => ({
    select: () => ({ eq: (_key: string, wallet: string) => ({ maybeSingle: async () => ({ data: stored?.owner_address === wallet ? stored : null, error: failed ? { code: "08006" } : null }) }) }),
    upsert: vi.fn(async (value: Omit<typeof row, "enabled">) => { if (!failed && !stored) stored = { ...value, enabled: true }; return { error: failed ? { code: "08006" } : null }; }),
  }));
  return { from };
}

describe("permanent verified USDC receiving address", () => {
  it("saves verified details and retrieves them in a later request without TSD", async () => {
    const sb = db();
    expect(await saveUsdcRecord(sb as never, owner, deposit)).toEqual(deposit);
    const nonce = vi.fn(async () => ({ nonce: "new-nonce" }));
    expect(await savedOrNonce(() => readUsdcRecord(sb as never, owner), nonce)).toEqual({ deposit });
    expect(nonce).not.toHaveBeenCalled();
  });
  it("requests a nonce only when no permanent record exists", async () => {
    const nonce = vi.fn(async () => ({ nonce: "new-nonce" }));
    expect(await savedOrNonce(() => readUsdcRecord(db() as never, owner), nonce)).toEqual({ nonce: "new-nonce" });
    expect(nonce).toHaveBeenCalledTimes(1);
  });
  it("never gives another wallet this wallet's saved address", async () => {
    expect(await readUsdcRecord(db(row) as never, "another-wallet")).toBeNull();
  });
  it("never saves a client-supplied mismatched or malformed reply", async () => {
    const sb = db();
    await expect(saveUsdcRecord(sb as never, owner, { ...deposit, destination: "another-wallet" })).rejects.toThrow("Nothing was saved");
    await expect(saveUsdcRecord(sb as never, owner, { ...deposit, depositAddress: "0x123" })).rejects.toThrow("Nothing was saved");
    expect(sb.from).not.toHaveBeenCalled();
  });
  it("does not re-point a permanent address on a conflicting registration", async () => {
    const sb = db(row);
    await expect(saveUsdcRecord(sb as never, owner, { ...deposit, depositAddress: `0x${"b".repeat(40)}` })).rejects.toThrow("details changed");
    expect(await readUsdcRecord(sb as never, owner)).toEqual(deposit);
  });
  it("allows identical concurrent registration without replacing the record", async () => {
    expect(await saveUsdcRecord(db(row) as never, owner, deposit)).toEqual(deposit);
  });
  it("disabled or corrupted records fail closed and do not reprovision", async () => {
    const nonce = vi.fn(async () => ({ nonce: "new-nonce" }));
    await expect(savedOrNonce(() => readUsdcRecord(db({ ...row, enabled: false }) as never, owner), nonce)).rejects.toThrow("paused");
    await expect(savedOrNonce(() => readUsdcRecord(db({ ...row, rails: [] }) as never, owner), nonce)).rejects.toThrow("verify");
    expect(nonce).not.toHaveBeenCalled();
  });
  it("storage failures do not fall back to provisioning or displaying unsaved details", async () => {
    const nonce = vi.fn(async () => ({ nonce: "new-nonce" }));
    await expect(savedOrNonce(() => readUsdcRecord(db(null, true) as never, owner), nonce)).rejects.toThrow("read");
    await expect(saveUsdcRecord(db(null, true) as never, owner, deposit)).rejects.toThrow("save");
    expect(nonce).not.toHaveBeenCalled();
  });
});