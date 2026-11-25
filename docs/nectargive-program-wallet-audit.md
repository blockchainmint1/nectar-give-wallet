# NectarGIVE — Give 2% program wallet now sourced live from NectarPay

**Change:** Removed the built-in program wallet `ToaRhmGqAW7PyvPJvbLJo69mnZwhaaA1vu` and the `GIVE_FEE` secret check.
The 2% wallet now comes only from `program_address` inside NectarPay's **signed** message at
`/api/public/v1/egiving/causes` (signer `TmFtZmNYbLmK9uiS3zcXdWUrShB9WqxVdQ`, verified before use).

## Rules
- Store checkout (`giveSplitFor`): split only when store is in Give, payer has a pinned cause, the cause is on the signed list, AND a signed `program_address` is present. If the invoice/QR/sticker also names `egiving.program_address`, it must equal the signed value, else no split (store paid in full).
- Card taps: `/api/public/card/pay` uses the same rule; `executePayment` re-fetches the signed list and `givingPlan` throws (tap fails, no funds move) without a valid signed program wallet.
- `pay/:invoiceId` parsing now reads `egiving.program_address`.
- On-device `validateSplitSend` still checks every output before signing.

## Status
- NectarPay reports commit `cc788bf` adds `program_address` (expected `TnrA8dWd4eYZekRVHXZjmwMznEDsVGdpsg`). At check time (2026-11-25 22:12 UTC) the live causes response did **not** yet include it — NectarPay must publish. Until then Give splits are safely skipped (store paid 100%).
- Tests: 246/246 passed (new: missing program wallet → no split; mismatch → no split; card tap without program wallet → refuse).

## Files
src/lib/give/charities.ts, causes.server.ts, split-rule.ts, constants.ts; src/lib/nfc-card.server.ts; src/lib/nectarpay.functions.ts; src/routes/api/public/card/pay.ts; src/components/wallet/nectarpay-sheet.tsx; tests; AGENTS.md.
