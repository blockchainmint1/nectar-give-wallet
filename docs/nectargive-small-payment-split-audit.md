# NectarGIVE: small-payment Give explanation

Date: November 26, 2026 UTC. Baseline: `040312aa6a3842441c0c5ffd24710375ee14c455`.
Candidate commit: recorded in the delivered auditor copy. Not published; independent audit approval required.

## Finding and user-facing rule

At a Give store, a saved approved charity must receive its share alongside the program share **when the purchase meets the existing minimums**. If a purchase cannot split, review should explain why before payment, not silently omit the two shares.

Bobby's screenshots show a $0.22 sale; the latest settled sale read at investigation start was $0.33 (`55a668bc38296e64cc07da33667c472cf0ad618159f9bc3b35043da50afcefd0`). NectarPay's signed lookup for the latter verified Give accepted, discount 10%, merchant minimum $0.30 and the current program address. The existing cents-rounded rules require at least $0.50 at a 10% discount for the program's share to reach one cent. These small purchases do not split; this is not a speed regression.

The preceding $1.11 payment (`f743f4765b92c44cb5bf2203e82cf7b6309aa8fb3fb3305a8ff38f9fbe55d691`) was decoded read-only from the node: type-7 Send-To-Many, $1.01 store / $0.08 Monson Church / $0.02 program. The saved recipient still matches Monson in the current verified signed causes list. No settled transaction or database record was changed.

## Changes

- Payment review retains its existing split calculation, unsigned preparation, local validation and fresh confirmation reads. It carries a display-only minimum derived from the same existing minimum helper and verified selected charity. When the payment is below it, review explicitly says that this payment goes fully to the store and the charity choice remains saved.
- Give selection page explains the ordinary $0.50 threshold and possible higher merchant minimum.
- Added concrete regressions for $0.22, $0.33, $0.50, the successful $1.11 split, and a higher $1.62 merchant minimum.
- No spending, authorization, rate, percentage, minimum, encryption, storage or scheduling change. The speed optimizations remain untouched.

## All related surfaces inspected

| Surface | Code read and assessment |
|---|---|
| Main wallet scanner | `wallet-dashboard.tsx`, `nectarpay-checkout.ts`: routes merchant intents into shared checkout; complies. |
| Send scanner | `send-sheet.tsx`: same merchant handoff; peer sends separate; complies. |
| Register QR review and confirmation | `nectarpay-sheet.tsx`: verified QR details, parallel Give reads, fresh confirmation reads and shared split rule; missing below-minimum explanation fixed. |
| Sticker lookup and amount checkout | `nectarpay-sticker.server.ts`, shared sheet: signed details and same split rule/review explanation. Sticker amount limits unchanged. |
| Invoice links and TSD selection | `nectarpay.functions.ts`, shared sheet: normalized Give fields and same split/review path; unchanged. |
| Direct or unknown merchant codes | Shared sheet: no verified participation, no split; unchanged. |
| Give selection, saved recipient reads/writes | `give.tsx`, `recipient.functions.ts`: verified signed choice persistence retained; page explanation corrected. |
| Signed list verification | `charities.ts`, `causes.functions.ts`, `causes.server.ts`: fresh signed cause/program addresses, no hard-coded destinations; unchanged. |
| Shared split and rounding | `split-rule.ts`, `transaction-policy.ts`: both shares must be positive; respects calculated and merchant minimums; unchanged. |
| NFC tap | `api/public/card/pay.ts`: same shared split eligibility; unchanged. |
| Card execution and delayed approval | `nfc-card.server.ts`, `api/public/telegram/webhook.ts`: executes recorded intent, validates locally, fresh program lookup for split; unchanged. Physical funded card acceptance is not established by this review. |
| Database reservation/approval | Read definitions of `nfc_reserve_payment` and `nfc_claim_approval`: reserve and advance pending payments, do not calculate charity allocations; unchanged. |
| POP award/retry jobs | `pop-claim.server.ts`, `api/public/pop-claims-retry.ts`: reward claims after purchase, not transfer splitting; unchanged. |
| Full-cover reward payments | `store-rewards.functions.ts`: separate reward redemption, not outgoing TSD transfers; unchanged. |

## Verification and limits

- Full wallet safety suite passed (final count in delivered copy), including cents/minimum tests and existing signer, NFC, transaction validation and checkout-speed tests.
- Preview build reports `build OK`; diff whitespace checks pass.
- Phone-sized browser check (393×852) confirms the Give minimum explanation is visible, no horizontal overflow and no runtime errors. Screenshot visually inspected.
- Read-only live signed list and signed latest-sale lookup verified; actual prior successful three-way transaction decoded.
- No fresh funded review/confirmation was exercised by the assistant and no money was sent. The new shared review message still needs Bobby's phone checkout check; do not characterize that flow or physical NFC as fully accepted.
- Screenshots supplied by Bobby were inspected as diagnostic evidence only; not embedded in the app or auditor source package.

## Auditor focus

Confirm `minimumGiveUsd` is presentation-only, cannot change split eligibility or destinations, adds no request/latency, and never relaxes confirmation validation. Review the complete patch against the baseline. Any proposed spending-policy change needs separate discussion and owner confirmation.