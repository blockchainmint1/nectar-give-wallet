// Server-only check of a wallet's receiving-only approval before TSD Bridge is asked.
import { z } from "zod";
import { verifyTxcMessage } from "@/lib/wallet/txc-message";
import { receivingMessage } from "./tsd-receiving";

const Approval = z.object({
  destination: z.string().regex(/^T[1-9A-HJ-NP-Za-km-z]{25,40}$/),
  nonce: z.string().regex(/^[A-Za-z0-9_-]{8,128}$/),
  issuedAt: z.string().datetime(),
  signature: z.string().regex(/^[A-Za-z0-9+/]{87}=$/),
});
export type CheckedApproval = z.infer<typeof Approval> & { message: string };

/** The approval must be fresh and signed by the destination wallet's own key. */
export function checkApproval(body: string, now = Date.now(), approvedOwner?: string): CheckedApproval | { reason: string } {
  let parsed: z.infer<typeof Approval>;
  try { parsed = Approval.parse(JSON.parse(body)); } catch { return { reason: "That approval wasn't complete. Try again." }; }
  if (approvedOwner !== undefined && parsed.destination !== approvedOwner) return { reason: "The approved wallet must receive this top-up." };
  const age = now - Date.parse(parsed.issuedAt);
  if (age < -60_000 || age > 5 * 60_000) return { reason: "That approval expired. Try again." };
  const message = receivingMessage(parsed.destination, parsed.nonce, parsed.issuedAt);
  if (!verifyTxcMessage(parsed.destination, message, parsed.signature)) return { reason: "Your wallet's approval didn't check out. Try again." };
  return { destination: parsed.destination, nonce: parsed.nonce, issuedAt: parsed.issuedAt, signature: parsed.signature, message };
}
