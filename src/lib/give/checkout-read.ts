import type { parseSignedCauses } from "./charities";

type SignedCauses = Parameters<typeof parseSignedCauses>[0];

/** Independent reads start together; failures retain the existing safe fallbacks. */
export async function readCheckoutGive(
  readRecipient: () => Promise<{ code: string | null }>,
  readCauses: () => Promise<SignedCauses>,
  fallbackCode: string | null,
): Promise<{ code: string | null; savedChoice: boolean; signed: SignedCauses | null }> {
  const [recipient, causes] = await Promise.allSettled([readRecipient(), readCauses()]);
  return {
    code: recipient.status === "fulfilled" ? recipient.value.code : fallbackCode,
    savedChoice: recipient.status === "fulfilled",
    signed: causes.status === "fulfilled" ? causes.value : null,
  };
}