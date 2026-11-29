// Bank top-ups through Bridge. Every call is signed by the wallet's owner key
// (same envelope as card/Give settings); no login.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Addr = z.string().regex(/^T[1-9A-HJ-NP-Za-km-z]{25,40}$/);
const Envelope = z.object({
  owner: Addr, ts: z.number().int(),
  action: z.enum(["bridge-tos", "bridge-start", "bridge-status"]),
  body: z.string().max(600), sig: z.string().min(40).max(200),
});
const Evm = z.string().regex(/^0x[0-9a-fA-F]{40}$/);

/** Step 1: a Bridge terms link that returns to our page with the agreement id. */
export const bridgeTosLink = createServerFn({ method: "POST" })
  .inputValidator((d) => Envelope.parse(d))
  .handler(async ({ data }) => {
    const s = await import("@/lib/nfc-card.server");
    s.verifyOwner(data, "bridge-tos");
    const { returnUrl } = z.object({ returnUrl: z.string().url().max(200) }).parse(JSON.parse(data.body));
    const allowed = ["https://wallet.give.nectar-pay.com", "https://nectar-give-wallet.lovable.app"];
    const origin = new URL(returnUrl).origin;
    if (!allowed.includes(origin) && !origin.endsWith(".lovable.app") && origin !== "http://localhost:8080") throw new Error("Unexpected return page");
    const { bridge } = await import("./bridge.server");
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
    }).parse(JSON.parse(data.body));
    const { bridge } = await import("./bridge.server");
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
    return { kycUrl: k.url };
  });

/** Step 3: status; once verified, create (once) the bank account that delivers USDC to TSD. */
export const bridgeStatus = createServerFn({ method: "POST" })
  .inputValidator((d) => Envelope.parse(d))
  .handler(async ({ data }) => {
    const s = await import("@/lib/nfc-card.server");
    s.verifyOwner(data, "bridge-status");
    const b = z.object({ depositAddress: Evm.nullable(), rail: z.enum(["base", "ethereum"]).nullable() }).parse(JSON.parse(data.body));
    const { bridge, toInstructions } = await import("./bridge.server");
    const sb = await s.admin();
    const { data: row } = await sb.from("bridge_customers").select("*").eq("owner_address", data.owner).maybeSingle();
    if (!row) return { stage: "new" as const };
    const c = await bridge<{ status?: string }>(`/customers/${encodeURIComponent(row.customer_id)}`);
    const status = c.status ?? "unknown";
    if (status !== "active") {
      if (["rejected", "offboarded", "paused"].includes(status)) return { stage: "blocked" as const, status };
      const k = await bridge<{ url: string }>(`/customers/${encodeURIComponent(row.customer_id)}/kyc_link`).catch(() => null);
      return { stage: "verifying" as const, status, kycUrl: k?.url ?? null };
    }
    if (row.virtual_account_id) {
      const va = await bridge<{ source_deposit_instructions?: Record<string, unknown> }>(
        `/customers/${encodeURIComponent(row.customer_id)}/virtual_accounts/${encodeURIComponent(row.virtual_account_id)}`);
      const changed = b.depositAddress && b.depositAddress.toLowerCase() !== (row.destination_address ?? "").toLowerCase();
      return { stage: "ready" as const, instructions: toInstructions(va.source_deposit_instructions), destination: row.destination_address, rail: row.destination_rail, destinationChanged: Boolean(changed) };
    }
    if (!b.depositAddress || !b.rail) return { stage: "needs-tsd" as const };
    const va = await bridge<{ id: string; source_deposit_instructions?: Record<string, unknown> }>(
      `/customers/${encodeURIComponent(row.customer_id)}/virtual_accounts`, {
        method: "POST", idem: `nectargive-va-${data.owner}`,
        body: { source: { currency: "usd" }, destination: { currency: "usdc", payment_rail: b.rail, address: b.depositAddress } },
      });
    await sb.from("bridge_customers").update({ virtual_account_id: va.id, destination_address: b.depositAddress, destination_rail: b.rail, updated_at: new Date().toISOString() }).eq("owner_address", data.owner);
    return { stage: "ready" as const, instructions: toInstructions(va.source_deposit_instructions), destination: b.depositAddress, rail: b.rail, destinationChanged: false };
  });
