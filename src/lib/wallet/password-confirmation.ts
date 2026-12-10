/** Compare exact entries, without trimming or changing the wallet password. */
export function passwordsMismatch(password: string, confirmation: string): boolean {
  return confirmation.length > 0 && password !== confirmation;
}