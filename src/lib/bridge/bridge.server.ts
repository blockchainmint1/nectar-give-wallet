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
