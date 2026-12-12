// Durable, server-verified receiving details. Never populated from client input.
import { acceptDeposit, type UsdcDeposit } from "./usdc-deposit";
import type { openEnvelope } from "./bridge.server";

type Db = Awaited<ReturnType<typeof openEnvelope>>;
const COLUMNS = "owner_address,deposit_address,rails,min_usd,max_usd,fee_bps,enabled";

export async function readUsdcRecord(sb: Db, owner: string): Promise<UsdcDeposit | null> {
  const { data, error } = await sb.from("usdc_receiving_addresses").select(COLUMNS).eq("owner_address", owner).maybeSingle();
  if (error) throw new Error("Couldn't read your saved USDC address. Try again.");
  if (!data) return null;
  if (!data.enabled) throw new Error("USDC top-ups are paused for this wallet. Don't send funds.");
  const checked = acceptDeposit({ destination: data.owner_address, depositAddress: data.deposit_address, rails: data.rails, minUsd: data.min_usd, maxUsd: data.max_usd, feeBps: data.fee_bps }, owner);
  if (!checked) throw new Error("Couldn't verify your saved USDC details. Don't send funds.");
  return checked;
}

export async function saveUsdcRecord(sb: Db, owner: string, reply: unknown): Promise<UsdcDeposit> {
  const checked = acceptDeposit(reply, owner);
  if (!checked) throw new Error("Couldn't verify your USDC details. Nothing was saved.");
  // Ignore concurrent duplicate creation; never update or re-point an address.
  const { error } = await sb.from("usdc_receiving_addresses").upsert({ owner_address: owner, deposit_address: checked.depositAddress.toLowerCase(), rails: checked.rails, min_usd: checked.minUsd, max_usd: checked.maxUsd, fee_bps: checked.feeBps }, { onConflict: "owner_address", ignoreDuplicates: true });
  if (error) throw new Error("Couldn't save your USDC address. Try again.");
  const stored = await readUsdcRecord(sb, owner);
  if (!stored || stored.depositAddress.toLowerCase() !== checked.depositAddress.toLowerCase()) throw new Error("USDC receiving details changed. Don't send funds.");
  return stored;
}

/** Existing records skip both TSD's nonce and its provisioning request. */
export async function savedOrNonce(read: () => Promise<UsdcDeposit | null>, nonce: () => Promise<{ nonce: string } | { reason: string }>) {
  const deposit = await read();
  return deposit ? { deposit } : await nonce();
}