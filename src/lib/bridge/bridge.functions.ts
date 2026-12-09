// Bank top-ups through Bridge. Every call is signed by the wallet's owner key
// (same envelope as card/Give settings); no login.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Addr = z.string().regex(/^T[1-9A-HJ-NP-Za-km-z]{25,40}$/);
const Envelope = z.object({
  owner: Addr, ts: z.number().int(),
  action: z.enum(["bridge-tos", "bridge-start", "bridge-status", "bridge-receive-nonce", "bridge-receive"]),
  body: z.string().max(600), sig: z.string().min(40).max(200),
});
const Evm = z.string().regex(/^0x[0-9a-fA-F]{40}$/);
type Limits = { minUsd: number; maxUsd: number; feeBps: number };

/** Step 1: a Bridge terms link that returns to our page with the agreement id. */
export const bridgeTosLink = createServerFn({ method: "POST" })
  .inputValidator((d) => Envelope.parse(d))
  .handler(async ({ data }) => {
    const s = await import("@/lib/nfc-card.server");
    s.verifyOwner(data, "bridge-tos");
    const { returnUrl } = z.object({ returnUrl: z.string().url().max(200) }).parse(JSON.parse(data.body));
    const { bridge, allowedReturnUrl } = await import("./bridge.server");
    allowedReturnUrl(returnUrl);
    const r = await bridge<{ url: string }>("/customers/tos_links", { method: "POST" });
    const u = new URL(r.url);
    if (u.protocol !== "https:" || !u.hostname.endsWith("bridge.xyz")) throw new Error("Unexpected Bridge link");
    u.searchParams.set("redirect_uri", returnUrl);
    return { url: u.toString() };
  });

/** Step 2: create (once) the Bridge customer and return its hosted ID-check link. */
export const bridgeStart = createServerFn({ method: "POST" })
  .inputValidator((d) => Envelope.parse(d))
  .handler(async ({ data }) => {
    const s = await import("@/lib/nfc-card.server");
    s.verifyOwner(data, "bridge-start");
    const b = z.object({
      firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().min(1).max(80),
      email: z.string().trim().email().max(160), agreementId: z.string().uuid(),
      returnUrl: z.string().url().max(200).optional(),
    }).parse(JSON.parse(data.body));
    const { bridge, kycLinkWithReturn } = await import("./bridge.server");
    const sb = await s.admin();
    const { data: row } = await sb.from("bridge_customers").select("customer_id").eq("owner_address", data.owner).maybeSingle();
    let id = row?.customer_id;
    if (!id) {
      const c = await bridge<{ id: string }>("/customers", {
        method: "POST", idem: `nectargive-${data.owner}`,
        body: { type: "individual", first_name: b.firstName, last_name: b.lastName, email: b.email, signed_agreement_id: b.agreementId },
      });
      id = c.id;
      const { error } = await sb.from("bridge_customers").insert({ owner_address: data.owner, customer_id: id });
      if (error) throw new Error("Couldn't save your Bridge account");
    }
    const k = await bridge<{ url: string }>(`/customers/${encodeURIComponent(id)}/kyc_link`);
    return { kycUrl: kycLinkWithReturn(k.url, b.returnUrl) };
  });

/** Step 3: status; once verified, create (once) the bank account that delivers USDC to TSD. */
export const bridgeStatus = createServerFn({ method: "POST" })
  .inputValidator((d) => Envelope.parse(d))
  .handler(async ({ data }) => {
    const s = await import("@/lib/nfc-card.server");
    s.verifyOwner(data, "bridge-status");
    const b = z.object({ depositAddress: Evm.nullable(), rail: z.enum(["base", "ethereum"]).nullable(), returnUrl: z.string().url().max(200).optional() }).parse(JSON.parse(data.body));
    const { bridge, toInstructions, kycLinkWithReturn } = await import("./bridge.server");
    const { receivingConfigured } = await import("./tsd-receiving.server");
    const auto = receivingConfigured();
    const sb = await s.admin();
    const { data: row } = await sb.from("bridge_customers").select("*").eq("owner_address", data.owner).maybeSingle();
    if (!row) return { stage: "new" as const };
    const c = await bridge<{ status?: string }>(`/customers/${encodeURIComponent(row.customer_id)}`);
    const status = c.status ?? "unknown";
    if (status !== "active") {
      if (["rejected", "offboarded", "paused"].includes(status)) return { stage: "blocked" as const, status };
      const k = await bridge<{ url: string }>(`/customers/${encodeURIComponent(row.customer_id)}/kyc_link`).catch(() => null);
      return { stage: "verifying" as const, status, kycUrl: k ? kycLinkWithReturn(k.url, b.returnUrl) : null };
    }
    if (row.virtual_account_id) {
      const va = await bridge<{ source_deposit_instructions?: Record<string, unknown> }>(
        `/customers/${encodeURIComponent(row.customer_id)}/virtual_accounts/${encodeURIComponent(row.virtual_account_id)}`);
      const changed = b.depositAddress && b.depositAddress.toLowerCase() !== (row.destination_address ?? "").toLowerCase();
      return { stage: "ready" as const, instructions: toInstructions(va.source_deposit_instructions), destination: row.destination_address, rail: row.destination_rail, destinationChanged: Boolean(changed), receivingDestination: row.receiving_destination, limits: null as Limits | null };
    }
    if (!b.depositAddress || !b.rail) return { stage: "needs-tsd" as const, auto };
    const va = await bridge<{ id: string; source_deposit_instructions?: Record<string, unknown> }>(
      `/customers/${encodeURIComponent(row.customer_id)}/virtual_accounts`, {
        method: "POST", idem: `nectargive-va-${data.owner}`,
        body: { source: { currency: "usd" }, destination: { currency: "usdc", payment_rail: b.rail, address: b.depositAddress } },
      });
    await sb.from("bridge_customers").update({ virtual_account_id: va.id, destination_address: b.depositAddress, destination_rail: b.rail, updated_at: new Date().toISOString() }).eq("owner_address", data.owner);
    return { stage: "ready" as const, instructions: toInstructions(va.source_deposit_instructions), destination: b.depositAddress as string | null, rail: b.rail as string | null, destinationChanged: false, receivingDestination: null as string | null, limits: null as Limits | null };
  });

/** One-time nonce from TSD Bridge for the wallet's receiving-only approval. */
export const bridgeReceiveNonce = createServerFn({ method: "POST" })
  .inputValidator((d) => Envelope.parse(d))
  .handler(async ({ data }) => {
    const s = await import("@/lib/nfc-card.server");
    s.verifyOwner(data, "bridge-receive-nonce");
    const { getReceivingNonce } = await import("./tsd-receiving.server");
    return getReceivingNonce();
  });

/** Register the wallet's own address with TSD Bridge (no popup, no member login),
 *  then create (once) the bank account that pays USDC to the validated landing
 *  address. Anything short of a fully validated "ready" reply changes nothing. */
export const bridgeReceive = createServerFn({ method: "POST" })
  .inputValidator((d) => Envelope.parse(d))
  .handler(async ({ data }) => {
    const s = await import("@/lib/nfc-card.server");
    s.verifyOwner(data, "bridge-receive");
    const no = (reason: string) => ({ stage: "unavailable" as const, reason });
    const b = z.object({
      destination: Addr, nonce: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/),
      issuedAt: z.string().datetime(), signature: z.string().regex(/^[A-Za-z0-9+/]{87}=$/),
    }).parse(JSON.parse(data.body));
    const age = Date.now() - Date.parse(b.issuedAt);
    if (age < -60_000 || age > 5 * 60_000) return no("That approval expired. Try again.");
    const { receivingMessage } = await import("./tsd-receiving");
    const message = receivingMessage(b.destination, b.nonce, b.issuedAt);
    const { verifyTxcMessage } = await import("@/lib/wallet/txc-message");
    if (!verifyTxcMessage(b.destination, message, b.signature)) return no("Your wallet's approval didn't check out. Try again.");
    const { bridge, toInstructions } = await import("./bridge.server");
    const sb = await s.admin();
    const { data: row } = await sb.from("bridge_customers").select("*").eq("owner_address", data.owner).maybeSingle();
    if (!row) return no("Finish Bridge's identity check first.");
    // Saved bank details stay bound to their wallet for good; never repoint.
    if (row.receiving_destination && row.receiving_destination !== b.destination) return no("These bank details belong to a different wallet.");
    const c = await bridge<{ status?: string }>(`/customers/${encodeURIComponent(row.customer_id)}`);
    if (c.status !== "active") return no("Finish Bridge's identity check first.");
    const { registerReceiving } = await import("./tsd-receiving.server");
    const reg = await registerReceiving({ ...b, message });
    if (!reg.ok) return no(reg.reason);
    const limits: Limits = { minUsd: reg.minUsd, maxUsd: reg.maxUsd, feeBps: reg.feeBps };
    const cust = encodeURIComponent(row.customer_id);
    if (row.virtual_account_id) {
      const same = reg.depositAddress.toLowerCase() === (row.destination_address ?? "").toLowerCase() &&
        (row.destination_rail === "base" || row.destination_rail === "ethereum") && reg.rails.includes(row.destination_rail);
      if (!same) return no("Your saved bank details point somewhere else. Don't send money — contact support.");
      if (!row.receiving_destination) {
        const { error } = await sb.from("bridge_customers").update({ receiving_destination: b.destination, updated_at: new Date().toISOString() }).eq("owner_address", data.owner);
        if (error) return no("Couldn't save your receiving wallet. Try again.");
      }
      const va = await bridge<{ source_deposit_instructions?: Record<string, unknown> }>(`/customers/${cust}/virtual_accounts/${encodeURIComponent(row.virtual_account_id)}`);
      return { stage: "ready" as const, instructions: toInstructions(va.source_deposit_instructions), destination: row.destination_address, rail: row.destination_rail, destinationChanged: false, receivingDestination: b.destination as string | null, limits: limits as Limits | null };
    }
    const va = await bridge<{ id: string; source_deposit_instructions?: Record<string, unknown> }>(`/customers/${cust}/virtual_accounts`, {
      method: "POST", idem: `nectargive-va-${data.owner}`,
      body: { source: { currency: "usd" }, destination: { currency: "usdc", payment_rail: reg.rail, address: reg.depositAddress } },
    });
    const { error } = await sb.from("bridge_customers").update({ virtual_account_id: va.id, destination_address: reg.depositAddress, destination_rail: reg.rail, receiving_destination: b.destination, updated_at: new Date().toISOString() }).eq("owner_address", data.owner);
    if (error) return no("Couldn't save your bank details. Try again.");
    return { stage: "ready" as const, instructions: toInstructions(va.source_deposit_instructions), destination: reg.depositAddress as string | null, rail: reg.rail as string | null, destinationChanged: false, receivingDestination: b.destination as string | null, limits: limits as Limits | null };
  });
