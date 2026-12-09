/** Bank instructions are visible only after a verified receiving connection matches. */
export function canShowBankInstructions(
  connectedAddress: string | null,
  connectedRail: "base" | "ethereum" | null,
  bankAddress: string | null,
  bankRail: string | null,
  destinationChanged: boolean,
): boolean {
  return Boolean(connectedAddress && /^0x[0-9a-fA-F]{40}$/.test(connectedAddress) &&
    connectedRail && bankAddress && !destinationChanged &&
    connectedAddress.toLowerCase() === bankAddress.toLowerCase() && connectedRail === bankRail);
}
/** One-tap delivery is offered to verified wallets without bank details, and to
 *  wallets whose bank details were made through the old popup and are not yet
 *  bound to a wallet. Never when the saved landing address has changed. */
export function offerOneTap(st: {
  stage: string; auto?: boolean; destinationChanged?: boolean; receivingDestination?: string | null;
} | null, showingInstructions: boolean): boolean {
  if (!st || st.auto !== true) return false;
  if (st.stage === "needs-tsd") return true;
  return st.stage === "ready" && !showingInstructions && !st.destinationChanged && !st.receivingDestination;
}
/** Same-site channel the identity-check return page uses to wake the wallet. */
export const KYC_CHANNEL = "nectargive-bridge-kyc";
