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
/** Same-site channel the identity-check return page uses to wake the wallet. */
export const KYC_CHANNEL = "nectargive-bridge-kyc";
