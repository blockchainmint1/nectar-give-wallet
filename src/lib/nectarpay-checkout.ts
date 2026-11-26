import type { ScanIntent } from "./wallet/scan-parse";

export type StoreRequest =
  | { invoiceId: string; nonce: string | null }
  | { direct: { to: string; amount: number | null; merchant: string | null; memo: string | null } }
  | { sticker: { code: string } }
  | { qr: { invoiceId: string | null; to: string; amount: number | null; merchant: string | null; memo: string | null } };

/** Every merchant scan enters the same verified checkout, including scans inside Send. */
export function storeRequestFromScan(intent: ScanIntent): StoreRequest | null {
  if (intent.kind === "nectar_sticker") return { sticker: { code: intent.code } };
  if (intent.kind === "nectarpay") return { invoiceId: intent.invoiceId, nonce: intent.nonce };
  if (intent.kind === "payment" && intent.asset === "tsd" && (intent.invoiceId || intent.merchant)) {
    return { qr: { invoiceId: intent.invoiceId ?? null, to: intent.to, amount: intent.amount, merchant: intent.merchant, memo: intent.memo } };
  }
  return null;
}