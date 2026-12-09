// Bridge (bridge.xyz) onramp: bank dollars -> USDC delivered to the wallet's own
// tsd.honest.money deposit address, where TSD mints into the wallet. NectarGIVE
// never holds funds; Bridge holds identity data, we store only ids.
const API = "https://api.bridge.xyz/v0";

function key(): string {
  const k = process.env.bridge_api;
  if (!k) throw new Error("Bank top-ups are not configured");
  return k;
}

export async function bridge<T>(path: string, init: { method?: string; body?: unknown; idem?: string } = {}): Promise<T> {
  const headers: Record<string, string> = { "Api-Key": key(), Accept: "application/json" };
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  if (init.method === "POST") headers["Idempotency-Key"] = init.idem ?? crypto.randomUUID();
  const res = await fetch(`${API}${path}`, {
    method: init.method ?? "GET", headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(15_000),
  });
  const text = await res.text();
  if (!res.ok) {
    console.error(`[bridge] ${init.method ?? "GET"} ${path.replace(/\/[^/]*$/, "/…")} ${res.status}`);
    throw new Error("Bridge couldn't complete that step — please try again");
  }
  return (text ? JSON.parse(text) : {}) as T;
}

export type DepositInstructions = {
  bankName: string; accountNumber: string; routingNumber: string;
  beneficiaryName: string; beneficiaryAddress: string; bankAddress: string; rails: string[];
};

export function toInstructions(i: Record<string, unknown> | undefined): DepositInstructions | null {
  if (!i) return null;
  const s = (k: string) => (typeof i[k] === "string" ? (i[k] as string) : "");
  if (!s("bank_account_number") || !s("bank_routing_number")) return null;
  return {
    bankName: s("bank_name"), accountNumber: s("bank_account_number"), routingNumber: s("bank_routing_number"),
    beneficiaryName: s("bank_beneficiary_name"), beneficiaryAddress: s("bank_beneficiary_address"),
    bankAddress: s("bank_address"),
    rails: Array.isArray(i.payment_rails) ? (i.payment_rails as unknown[]).filter((x): x is string => typeof x === "string") : [],
  };
}

const RETURN_ORIGINS = ["https://wallet.give.nectar-pay.com", "https://nectar-give-wallet.lovable.app", "http://localhost:8080"];

/** Only our own /bridge-return page may be used as a return address. */
export function allowedReturnUrl(returnUrl: string): string {
  const u = new URL(returnUrl);
  const ok = RETURN_ORIGINS.includes(u.origin) || (u.protocol === "https:" && u.hostname.endsWith(".lovable.app"));
  if (!ok || u.pathname !== "/bridge-return") throw new Error("Unexpected return page");
  return u.toString();
}

/** Bridge's hosted identity check sends the person back to our return page when it finishes. */
export function kycLinkWithReturn(kycUrl: string, returnUrl: string | undefined): string {
  const u = new URL(kycUrl);
  const host = u.hostname;
  if (u.protocol !== "https:" || !(host === "bridge.withpersona.com" || host === "bridge.xyz" || host.endsWith(".bridge.xyz"))) throw new Error("Unexpected Bridge link");
  if (returnUrl) u.searchParams.set("redirect-uri", allowedReturnUrl(returnUrl));
  return u.toString();
}
