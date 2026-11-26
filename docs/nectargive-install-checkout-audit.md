# NectarGIVE — installation and checkout-speed audit handoff

Date: November 26, 2026 (UTC).
Baseline: `76cb395` (POP retry repair). Candidate commit is identified in the delivered copy of this report.
Publication: not performed; independent auditor approval required.

## Scope and user rules

1. Tapping Install must open the browser installation prompt or useful instructions, never silently do nothing.
2. Merchant QR codes must use the same verified payment screen wherever they are scanned; optional notices and unrelated checks must not hold it up.
3. A selected cause plus a Give merchant uses verified, current cause/program addresses. Payment speed must not bypass local transaction validation, owner approval, fresh confirmation reads, or existing split/minimum rules.

## Findings

- The homepage had no persistent Install action. Existing wallet/Settings buttons only showed instructions; the captured browser installation event was never prompted. Existing copy still called the app POP Wallet.
- Invoice reads and sticker creation explicitly waited up to 1,500 ms for optional scan-time notices. Signed register QR reads already notify inside NectarPay and were not waiting for a duplicate wallet notice.
- The wallet waited until Review to read the saved Give recipient, then fetched the signed causes list sequentially. These independent reads now overlap with sale lookup and with each other. Confirmation performs fresh reads again.
- Bobby clarified the six-second delay is after tapping Review, not the initial scan. Instrumented unsigned draft preparation checked approximately 100 UTXOs although one input funded the fee. Both unsigned builders now select candidate inputs first and check only those inputs, replacing spent candidates until enough verified coins cover the original output/fee/change requirements. Exclusions and confirmed-first/value sorting are unchanged; relay still checks every signed input immediately before broadcast. No fee floor, dust, asset, signing, ownership or spending limit changed.
- Scanning a named TSD merchant code inside Send previously entered peer-send preparation, bypassing the shared NectarPay/Give checkout. Both scanners now use a single tested intent mapper.
- The most recent $1.80 transaction was actually split successfully. Confirmed Omni type 7, valid, transaction `83939e2333d640bce85b1e95f1b36b9b03263b394e33e6b75c900cb9635fcf5e`; decoded allocations/output addresses: store `TZmuPvVQuQcAWsijcoPsVw7JtoGQQ7pEaS` 1.63 TSD, Monson `Tni4twubgTnpAWSTuKGgNqMj83dEF1yh6L` 0.14 TSD, program `TnrA8dWd4eYZekRVHXZjmwMznEDsVGdpsg` 0.03 TSD. These are evidence of that settled payment, not configuration or newly hard-coded destinations.

## Coverage — code read, changes, and execution

| Place | Rule assessment and action |
| --- | --- |
| Homepage `src/routes/index.tsx` | Added shared Install action; phone/desktop verified. |
| Shared installation component + `home-screen-install.ts` | Uses single-use prompt, manual fallback on absence/failure, browser-owned dismissal, appinstalled state; Android/iOS/desktop dialogs and synthetic prompt path verified. |
| Wallet dashboard + Settings install cards | Shared action now invokes browser prompt or instructions; both verified with unlocked unfunded test wallet. |
| Wallet setup hint | Read code; uses updated NectarGIVE-independent browser instructions. |
| Root head + manifest/icons | Read metadata; corrected Apple home-screen name. Existing manifest and icon files unchanged, installation manifest tests pass. |
| Existing offline wrapper | Read `pwa-register.ts`; unchanged. No new service worker, cache cleanup, offline package or registration behavior. |
| Native release/update install buttons | Read `update-check-card.tsx`; native-only downloads are separate from home-screen installation and unchanged. Web users have no APK download button. |
| Camera/manual QR dialog | Read code; routes decoded/pasted text immediately, browser-only decoder remains lazily imported. No camera change. Manual real-code flows exercised. |
| Main wallet scanner | Shared `storeRequestFromScan` maps merchant QR/invoice/sticker; real signed paid QR exercised. |
| Send-sheet scanner | Fixed merchant bypass; same mapper and checkout; real signed paid QR exercised. Peer address path retained. |
| QR lookup / sticker lookup / invoice lookup | Read all; signature checks, scanned-address binding and live lookup preserved. Optional notices on invoice reads and sticker creation now scheduled without waiting. |
| Checkout review / Confirm and pay | Parallel reads and request-scoped prefetch only for review; confirmation always reloads. Signed cause parsing, saved-choice precedence, change detection and local PSBT validation unchanged. |
| Give selection / signed owner endpoints | Read `give.tsx`, `recipient.functions.ts`, `nfc-cards.ts`; no changes to selections, signed ownership rules or stored records. |
| Give split helper / transaction policy | Read; no split percentages, minimums, rounding, output authorization, or fee limit changes. Safety tests run. |
| Unsigned simple-send / split-send builders | Read and changed `send.server.ts` to share tested `selectPaymentCoins`; all used inputs still checked, spent candidates replaced, unrelated coins not queried. Applies to merchant checkout, peer Send, card execution and other existing prepare callers. Relay unchanged and read. |
| Card payment reservation / execution | Read public card pay route and `executePayment`/`givingPlan`; continue using the shared split rule and fresh signed program address. No card API or custody changes. |
| Optional scan notices / submitted notices | Read background and progress modules; scan notice scheduling changed only at invoice/sticker callers. Submitted notices keep existing bounded inline attempt, background retries and signed transaction binding. |
| POP reward retry / settlement jobs | No changes; separate from opening payment review. Existing safety suite covers these modules; no settled data updated. |
| Database Give functions/data | Read saved recipient via read-only query; Monson saved before the $1.80 sale. No migration, policy, setting, scheduler or database-function changes. |
| Order status page | Read; separate top-up/cash-out handoff, not merchant checkout; unchanged. |

## Validation and limits

- Full wallet safety suite: **264 passed across 36 test files**; includes new installation, parallel-read, notice-nonblocking, scanner-routing and selected-input tests.
- Preview builds report build OK after edits. Content-route head metadata inspected; no missing leaf metadata detected.
- Android 393×852, iPhone 393×852 and desktop 1280×1800 installation checks: no runtime errors or overflow in tested screens; dialogs close with Escape.
- Real signed settled invoice opened through the main scanner in 1,884 ms in one preview run and through Send's scanner into the same merchant checkout. This is not a comparison against an unpaid invoice or a guarantee for all phones/networks.
- Actual measured partner calls before edits: signed QR lookup 1,373 / 420 / 391 ms; public causes lookup 1,067 ms. Removing serial reads and optional waits reduces wallet-side waiting, but NectarPay/network latency remains.
- Instrumented real unsigned split draft using the existing payer/destinations, without signing or broadcasting: 1,334 ms before the selected-input optimization, 874 ms after. The latter performed exactly four remote reads (fee, coin list, one spent-output check, previous transaction), rather than checking approximately 100 coins. Separate runs include network variance; this is not a full six-second phone-screen benchmark.
- No funds sent, no settlement records modified, no saved choices changed. Unfunded public-test-phrase wallet stayed local to the browser; its onboarding activation request was intercepted, not registered.
- Bobby declined sharing a fresh QR. Full Review → Confirm timing on his phone, physical Safari/Chrome installation and funded three-way-payment phone acceptance remain owner/auditor tests. No approval or full end-to-end speed claim is made.

## Auditor review priorities

- Verify fresh confirmation reads and unchanged local validation/biometric tap boundaries.
- Check scan-time background lifetime in published Workers; a notice failure must never become settlement or block payment.
- Review the Send-scanner handoff, single-use browser prompt lifecycle, and instruction fallback on phones/embedded preview.
- No audit suggestions are applied automatically; discuss impacts with Bobby before adopting further security changes.