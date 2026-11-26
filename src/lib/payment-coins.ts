export type PaymentCoin = { txid: string; vout: number; value: number };

/** Check every selected input, not unrelated coins the payment will never use. */
export async function selectPaymentCoins(
  candidates: PaymentCoin[],
  coversPayment: (total: number, count: number) => boolean,
  isUnspent: (txid: string, vout: number) => Promise<boolean>,
): Promise<PaymentCoin[]> {
  const selected: PaymentCoin[] = [];
  let total = 0;
  let cursor = 0;
  while (cursor < candidates.length) {
    const batch: PaymentCoin[] = [];
    let proposed = total;
    while (cursor < candidates.length && !coversPayment(proposed, selected.length + batch.length)) {
      const coin = candidates[cursor];
      cursor++;
      if (!coin) continue;
      batch.push(coin);
      proposed += coin.value;
    }
    if (!batch.length) break;
    const checked = await Promise.all(batch.map(async (coin) => ({ coin, available: await isUnspent(coin.txid, coin.vout) })));
    for (const { coin, available } of checked) {
      if (!available) continue;
      selected.push(coin);
      total += coin.value;
    }
    if (coversPayment(total, selected.length)) break;
  }
  return selected;
}