# NectarPay action request — NectarGIVE NFC

NectarGIVE has its partner ID and key saved. On November 25, 2026, two fresh signed, harmless requests to `/api/public/v1/qr/lookup` for nonexistent invoices returned **401 / Invalid partner signature**. No invoices were created and no money moved.

Please inspect the NectarGIVE wallet partner entry in this project's own database:
1. Confirm the entry is active and the partner ID is the one Bobby saved in NectarGIVE. Do not post saved secret values or fingerprints in chat.
2. Confirm the same shared partner key is configured on both sides through secure forms if correction is needed. Do not use the original wallet's legacy key/default partner.
3. Confirm pay URL is `https://wallet.give.nectar-pay.com/api/public/card/pay` and card domain is `wallet.give.nectar-pay.com`.
4. Verify a harmless nonexistent-invoice lookup returns a fresh signed 404 accepted by NectarGIVE.
5. Confirm NFC terminal reads forward the tag's full web address to partner routing. UID registration alone does not select NectarGIVE.

NectarGIVE now offers an Android Chrome Program card action that writes and reads back its canonical per-card URL. Hardware acceptance is still outstanding.

Give split blocker: NFC needs a fresh signed invoice response containing the approved `program_address`, bound to the invoice/merchant/discount. Your current public causes feed excludes this address. Please confirm the signed QR endpoint supplies it for nonce-bearing terminal invoices before a wallet migration; do not ask us to hard-code a payout address.

No funded tests or automatic credential changes are authorized by this handoff.