// The wallet's own USDC landing address at TSD Bridge, shown on the Top up
// screen. Client-safe: checks the server's reply again before anything is shown.
export const USDC_PILOT_MESSAGE = "USDC address top-ups are open to approved wallets while we test the first deposit. Use a step-by-step guide below for now.";

export type DepositRail = "base" | "ethereum";
export type UsdcDeposit = {
  destination: string; depositAddress: string; rails: DepositRail[];
  minUsd: number; maxUsd: number; feeBps: number;
};

/** Show an address only when it was issued for this exact wallet and is complete. */
export function acceptDeposit(reply: unknown, walletAddress: string | null | undefined): UsdcDeposit | null {
  const r = reply as Partial<UsdcDeposit> | null;
  if (!r || !walletAddress || r.destination !== walletAddress) return null;
  if (typeof r.depositAddress !== "string" || !/^0x[0-9a-fA-F]{40}$/.test(r.depositAddress)) return null;
  if (!Array.isArray(r.rails)) return null;
  const rails = (["ethereum", "base"] as const).filter((x) => (r.rails as unknown[]).includes(x));
  if (rails.length === 0) return null;
  const { minUsd, maxUsd, feeBps } = r;
  if (typeof minUsd !== "number" || typeof maxUsd !== "number" || typeof feeBps !== "number") return null;
  if (!Number.isFinite(minUsd) || !Number.isFinite(maxUsd) || minUsd <= 0 || maxUsd < minUsd) return null;
  if (!Number.isInteger(feeBps) || feeBps < 0 || feeBps > 10_000) return null;
  return { destination: walletAddress, depositAddress: r.depositAddress, rails, minUsd, maxUsd, feeBps };
}

const NAMES: Record<DepositRail, string> = { ethereum: "Ethereum", base: "Base" };
/** "Ethereum or Base", or the single network TSD offers right now. */
export function networksLabel(rails: readonly DepositRail[]): string {
  return rails.map((r) => NAMES[r]).join(" or ");
}
/** 100 -> "1%", 25 -> "0.25%", 0 -> "No fee". */
export function feeLabel(feeBps: number): string {
  return feeBps === 0 ? "No fee" : `${Number((feeBps / 100).toFixed(2))}% fee`;
}

// Memory only, short-lived: a reload locks the wallet and asks TSD again, so a
// landing address is never read back from browser storage.
export const DEPOSIT_KEEP_MS = 10 * 60_000;
let kept: { at: number; deposit: UsdcDeposit } | null = null;
export function keepDeposit(deposit: UsdcDeposit, now = Date.now()) { kept = { at: now, deposit }; }
export function keptDeposit(walletAddress: string | null | undefined, now = Date.now()): UsdcDeposit | null {
  if (!kept || !walletAddress || kept.deposit.destination !== walletAddress || now - kept.at > DEPOSIT_KEEP_MS || now < kept.at) return null;
  return kept.deposit;
}
export function forgetDeposit() { kept = null; }
