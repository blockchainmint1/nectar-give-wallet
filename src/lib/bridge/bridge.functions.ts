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

const PILOT = "Bridge Topup is open to approved wallets only for now.";

/** Step 1: a Bridge terms link that returns to our page with the agreement id. */
export const bridgeTosLink = createServerFn({ method: "POST" })
  .inputValidator((d) => Envelope.parse(d))
  .handler(async ({ data }) => {
    const { bridge, allowedReturnUrl, isBridgeHost, openEnvelope, pilotAllowed } = await import("./bridge.server");
    const sb = await openEnvelope(data, "bridge-tos");
    const { returnUrl } = z.object({ returnUrl: z.string().url().max(200) }).parse(JSON.parse(data.body));
    allowedReturnUrl(returnUrl);
    const { data: row } = await sb.from("bridge_customers").select("customer_id").eq("owner_address", data.owner).maybeSingle();
    if (!(await pilotAllowed(sb, data.owner, Boolean(row)))) throw new Error(PILOT);
    const r = await bridge<{ url: string }>("/customers/tos_links", { method: "POST" });
    const u = new URL(r.url);
    if (!isBridgeHost(u)) throw new Error("Unexpected Bridge link");
    u.searchParams.set("redirect_uri", returnUrl);
    return { url: u.toString() };
  });

/** Step 2: create (once) the Bridge customer and return its hosted ID-check link. */
export const bridgeStart = createServerFn({ method: "POST" })
  .inputValidator((d) => Envelope.parse(d))
  .handler(async ({ data }) => {
    const { bridge, checkedKycLink, kycLinkPath, openEnvelope, pilotAllowed, underDailyCap } = await import("./bridge.server");
    const sb = await openEnvelope(data, "bridge-start");
    const b = z.object({
      firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().min(1).max(80),
      email: z.string().trim().email().max(160), agreementId: z.string().uuid(),
      returnUrl: z.string().url().max(200).optional(),
    }).parse(JSON.parse(data.body));
    const { data: row } = await sb.from("bridge_customers").select("customer_id").eq("owner_address", data.owner).maybeSingle();
    let id = row?.customer_id;
    if (!id) {
      if (!(await pilotAllowed(sb, data.owner, false))) throw new Error(PILOT);
      const { count } = await sb.from("bridge_customers").select("owner_address", { count: "exact", head: true }).gt("created_at", new Date(Date.now() - 86_400_000).toISOString());
      if (!underDailyCap(count)) throw new Error("Bridge sign-ups are full for today. Please try again tomorrow.");
      const c = await bridge<{ id: string }>("/customers", {
        method: "POST", idem: `nectargive-${data.owner}`,
        body: { type: "individual", first_name: b.firstName, last_name: b.lastName, email: b.email, signed_agreement_id: b.agreementId },
      });
      id = c.id;
      const { error } = await sb.from("bridge_customers").insert({ owner_address: data.owner, customer_id: id });
      if (error) throw new Error("Couldn't save your Bridge account");
    }
    const k = await bridge<{ url: string }>(kycLinkPath(id, b.returnUrl));
    return { kycUrl: checkedKycLink(k.url) };
  });

/** Step 3: status; once Bridge approves bank pay-in, create (once) the bank account that delivers USDC to TSD. */
export const bridgeStatus = createServerFn({ method: "POST" })
  .inputValidator((d) => Envelope.parse(d))
  .handler(async ({ data }) => {
    const { bridge, toInstructions, checkedKycLink, kycLinkPath, customerGate, openEnvelope, pilotAllowed, popupMayCreate, mayReadBankDetails } = await import("./bridge.server");
    const sb = await openEnvelope(data, "bridge-status");
    const b = z.object({ depositAddress: Evm.nullable(), rail: z.enum(["base", "ethereum"]).nullable(), returnUrl: z.string().url().max(200).optional() }).parse(JSON.parse(data.body));
    const { receivingConfigured } = await import("./tsd-receiving.server");
    const auto = receivingConfigured();
    const { data: row } = await sb.from("bridge_customers").select("*").eq("owner_address", data.owner).maybeSingle();
    if (!row) return { stage: "new" as const, allowed: await pilotAllowed(sb, data.owner, false), pilotCode: data.owner };
    const c = await bridge<{ status?: string; endorsements?: unknown }>(`/customers/${encodeURIComponent(row.customer_id)}`);
    const status = c.status ?? "unknown";
    const gate = customerGate(c);
    if (gate === "blocked") return { stage: "blocked" as const, status };
    if (gate === "verifying") {
      const k = await bridge<{ url: string }>(kycLinkPath(row.customer_id, b.returnUrl)).catch(() => null);
      return { stage: "verifying" as const, status: status === "active" ? "bank_transfers_awaiting_approval" : status, kycUrl: k ? checkedKycLink(k.url) : null };
    }
    if (row.virtual_account_id) {
      const changed = Boolean(b.depositAddress && b.depositAddress.toLowerCase() !== (row.destination_address ?? "").toLowerCase());
      // A changed landing address, or a delivery re-check that failed and has not
      // passed since, means these bank details must not be used: withhold them.
      const failed = Boolean(row.delivery_check_failed_at);
      const va = !mayReadBankDetails(changed, row.delivery_check_failed_at) ? null : await bridge<{ source_deposit_instructions?: Record<string, unknown> }>(
        `/customers/${encodeURIComponent(row.customer_id)}/virtual_accounts/${encodeURIComponent(row.virtual_account_id)}`);
      return { stage: "ready" as const, instructions: va ? toInstructions(va.source_deposit_instructions) : null, destination: row.destination_address, rail: row.destination_rail, destinationChanged: changed, deliveryCheckFailed: failed, receivingDestination: row.receiving_destination, limits: null as Limits | null, auto };
    }
    // Once one-tap delivery is configured it is the only route that creates bank details.
    if (!popupMayCreate(auto, b.depositAddress, b.rail)) return { stage: "needs-tsd" as const, auto };
    const va = await bridge<{ id: string; source_deposit_instructions?: Record<string, unknown> }>(
      `/customers/${encodeURIComponent(row.customer_id)}/virtual_accounts`, {
        method: "POST", idem: `nectargive-va-${data.owner}`,
        body: { source: { currency: "usd" }, destination: { currency: "usdc", payment_rail: b.rail, address: b.depositAddress } },
      });
    await sb.from("bridge_customers").update({ virtual_account_id: va.id, destination_address: b.depositAddress, destination_rail: b.rail, updated_at: new Date().toISOString() }).eq("owner_address", data.owner);
    return { stage: "ready" as const, instructions: toInstructions(va.source_deposit_instructions), destination: b.depositAddress as string | null, rail: b.rail as string | null, destinationChanged: false, deliveryCheckFailed: false, receivingDestination: null as string | null, limits: null as Limits | null, auto };
  });

/** One-time nonce from TSD Bridge for the wallet's receiving-only approval. */
export const bridgeReceiveNonce = createServerFn({ method: "POST" })
  .inputValidator((d) => Envelope.parse(d))
  .handler(async ({ data }) => {
    const { openEnvelope } = await import("./bridge.server");
    const sb = await openEnvelope(data, "bridge-receive-nonce");
    // Only wallets that already hold a Bridge account may draw on TSD's shared allowance.
    const { data: row } = await sb.from("bridge_customers").select("customer_id").eq("owner_address", data.owner).maybeSingle();
    if (!row) return { reason: "Finish Bridge's identity check first." };
    const { getReceivingNonce } = await import("./tsd-receiving.server");
    const n = await getReceivingNonce();
    return "nonce" in n ? { ...n, now: Date.now() } : n;
  });

/** Register the wallet's own address with TSD Bridge (no popup, no member login),
 *  then create (once) the bank account that pays USDC to the validated landing
 *  address. Anything short of a fully validated "ready" reply changes nothing. */
export const bridgeReceive = createServerFn({ method: "POST" })
  .inputValidator((d) => Envelope.parse(d))
  .handler(async ({ data }) => {
    const { bridge, toInstructions, customerGate, openEnvelope, claimReceivingWallet, WALLET_TAKEN, sameDelivery } = await import("./bridge.server");
    const sb = await openEnvelope(data, "bridge-receive");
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
    const { data: row } = await sb.from("bridge_customers").select("*").eq("owner_address", data.owner).maybeSingle();
    if (!row) return no("Finish Bridge's identity check first.");
    // Saved bank details stay bound to their wallet for good; never repoint.
    if (row.receiving_destination && row.receiving_destination !== b.destination) return no("These bank details belong to a different wallet.");
    // One wallet, one Bridge identity: refuse before TSD or Bridge is asked for anything.
    if (!row.receiving_destination) {
      const { data: taken, error: takenErr } = await sb.from("bridge_customers").select("owner_address").eq("receiving_destination", b.destination).neq("owner_address", data.owner).limit(1);
      if (takenErr) return no("Couldn't check your receiving wallet. Try again.");
      if (taken.length) return no(WALLET_TAKEN);
    }
    const c = await bridge<{ status?: string; endorsements?: unknown }>(`/customers/${encodeURIComponent(row.customer_id)}`);
    if (customerGate(c) !== "ready") return no("Bridge hasn't approved bank transfers for this account yet.");
    const { registerReceiving } = await import("./tsd-receiving.server");
    const reg = await registerReceiving({ ...b, message });
    if (!reg.ok) return no(reg.reason);
    const limits: Limits = { minUsd: reg.minUsd, maxUsd: reg.maxUsd, feeBps: reg.feeBps };
    const cust = encodeURIComponent(row.customer_id);
    if (row.virtual_account_id) {
      if (!sameDelivery(reg.depositAddress, reg.rails, row.destination_address, row.destination_rail)) {
        // Record it so a reload cannot bring the bank details back.
        const { error } = await sb.from("bridge_customers").update({ delivery_check_failed_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("owner_address", data.owner);
        if (error) console.error("bridge delivery-check flag not saved");
        return no("Your saved bank details point somewhere else. Don't send money — contact support.");
      }
      if (!row.receiving_destination) {
        const refused = await claimReceivingWallet(sb, data.owner, b.destination);
        if (refused) return no(refused);
      }
      if (row.delivery_check_failed_at) {
        const { error } = await sb.from("bridge_customers").update({ delivery_check_failed_at: null, updated_at: new Date().toISOString() }).eq("owner_address", data.owner);
        if (error) return no("Couldn't save the passed check. Try again.");
      }
      const va = await bridge<{ source_deposit_instructions?: Record<string, unknown> }>(`/customers/${cust}/virtual_accounts/${encodeURIComponent(row.virtual_account_id)}`);
      return { stage: "ready" as const, instructions: toInstructions(va.source_deposit_instructions), destination: row.destination_address, rail: row.destination_rail, destinationChanged: false, deliveryCheckFailed: false, receivingDestination: b.destination as string | null, limits: limits as Limits | null, auto: true };
    }
    // Bind the wallet first: the database refuses a wallet another identity holds,
    // so no bank account is ever made for a second identity.
    if (!row.receiving_destination) {
      const refused = await claimReceivingWallet(sb, data.owner, b.destination);
      if (refused) return no(refused);
    }
    const va = await bridge<{ id: string; source_deposit_instructions?: Record<string, unknown> }>(`/customers/${cust}/virtual_accounts`, {
      method: "POST", idem: `nectargive-va-${data.owner}`,
      body: { source: { currency: "usd" }, destination: { currency: "usdc", payment_rail: reg.rail, address: reg.depositAddress } },
    });
    const { error } = await sb.from("bridge_customers").update({ virtual_account_id: va.id, destination_address: reg.depositAddress, destination_rail: reg.rail, receiving_destination: b.destination, updated_at: new Date().toISOString() }).eq("owner_address", data.owner);
    if (error) return no("Couldn't save your bank details. Try again.");
    return { stage: "ready" as const, instructions: toInstructions(va.source_deposit_instructions), destination: reg.depositAddress as string | null, rail: reg.rail as string | null, destinationChanged: false, deliveryCheckFailed: false, receivingDestination: b.destination as string | null, limits: limits as Limits | null, auto: true };
  });
