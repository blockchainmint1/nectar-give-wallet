# NectarGIVE remix setup — auditor handoff

Prepared November 25, 2026. **Audit required before publication.**

## Scope and references

Reviewed NectarPay App source snapshot `8db74e3c`; live Honest Money documentation at https://honest.money/api; current wallet database schema and secret **names only**. Current implementation commit is supplied with the delivered copy of this report.

## Changes to review

1. **HME destination isolation:** new public `src/lib/hme-config.ts` owns `np-give` identity and canonical wallet origin. Ticket verification, activity, registry, backups and affiliate lookup use it. Source `pop-wallet` tickets are rejected. Stable member-ID matching and nonce replay handling are unchanged.
2. **NectarPay partner isolation:** `nectarpay-key.server.ts` no longer falls back to the source wallet's `NFC_PAY_SECRET`; adds UUID validation for `NECTARPAY_PARTNER_ID`. Shared `claimHeaders` fails closed without the UUID and adds `X-HME-Partner` to signed QR/sticker, progress and reward requests. The request HMAC still binds the exact timestamp and raw body. Existing response signatures, merchant-output checks and retry behavior are retained.
3. **Credential-safe rejection logs:** NFC partner rejection no longer logs credential fingerprints or lengths. Logs contain only static rejection reasons. No key values or derived representations belong in the report, tests, application responses or logs.
4. **Regression coverage:** tests for np-give tickets/source-wallet rejection, matching activity identity, affiliate destination/header, explicit NectarPay partner headers, missing-ID failure, no legacy secret fallback and credential-free rejection logs. NFC split tests now explicitly stub their configuration, fixing dependency on real deployment secrets; this test isolation does **not** resolve live Give payout configuration.
5. **Configuration:** existing CARD_KEY_ENC preserved; new NECTARPAY_PARTNER_KEY and MINTER_WIF entered through secure forms. New NectarGIVE Notifications Telegram connection linked. No secret values copied from another project or printed.
6. **Telegram operational setup:** registered this project's existing protected receiver at the stable development host with `message` and `callback_query` updates. Registration and harmless signed-update acceptance verified. No wallet enrollment or actual approval-to-payment test performed. Plan an intentional transition to the audited production release; development webhooks must not be mistaken for audited production code.

## Runtime evidence

- `bunx vitest run`: **30 files, 238 tests passed**.
- Harness build log: **build OK** after implementation changes.
- Running app: imported public unfunded test wallet, linked an artificial UID card, saved a daily approval setting, read it back, then marked card lost. Mobile 390×844 and desktop 1357×907 inspected; no horizontal overflow or page runtime errors.
- Database before test: 0 cards, 0 encrypted keys, 0 payments, 0 Telegram links, 0 POP claims.
- After cleanup: 1 retired test card, 0 active cards, 0 encrypted keys, 0 card payments. Index retained by design; no historical data deleted.
- HME `np-give`: **47 trusted sites**, signature verified through the real server function. Not equivalent to SSO/backup acceptance.
- Telegram: unsigned POST rejected 401; signed empty update accepted 200; gateway registration/getWebhookInfo succeeded for @nectar_give_bot.
- Node read-only `omni_getproperty(37)` returned existing managed POP property. No issuance/grant transaction built, signed or broadcast.

## Unresolved release blockers and pre-existing findings

- **NectarPay UUID absent:** its own settings select but do not display `card_partners.id`. No private source database access is available here. Supply the UUID after adding a read-only Copy ID control in that project; save `NECTARPAY_PARTNER_ID` and verify a signed read-only lookup. `np-give` must not be substituted for the UUID.
- **POP issuance acceptance:** dedicated key is set, but issuer authorization/funding is not attested by this report. Verify against property #37 and a separately approved reward test; do not put a shopper's main-wallet key on the server. The source grant/award idempotency and uncertain-broadcast behavior need their own review before enabling retry delivery.
- **NFC Give program wallet:** `givingPlan` still uses a hardcoded platform constant plus GIVE_FEE equality check; `giveSplitFor` also has a fixed fallback. Modern NectarPay provides signed `program_address`. No migration was made to this inherited payment rule in the current scope. Correct/review carrying fresh verified program addresses through card reservation and local signing before funded Give tests. Tests passing with stubs are not proof of live configuration.
- **Fresh cause-feed authority:** pinned signed-causes verifier inherited unchanged; independently confirm it still matches NectarPay's current signed source before a Give transfer.
- **Physical card routing:** UID registration does not write the NDEF web address. NectarPay routes missing/unknown NDEF domains to its default partner. Use this wallet's exact domain, not a sibling/default identity, before real card payments.
- **HME acceptance:** canonical origin approval, sso:sign, backup permissions and profiles:read require real member verification. TSD bridge remains gated and its separate source partner contract was not renamed unilaterally.
- **Remix schedules:** safe list_http_schedules returned []; this does not attest to every possible SQL-only job. Configure and verify audited POP retry/directory schedules targeting this wallet rather than relying on the source roadmap's claims.
- **Source hub activation:** onboarding's best-effort legacy hub activation was refused in the test; wallet creation still succeeded. POP_PARTNER_KEY for source hub onboarding/event rewards was not supplied. Do not advertise the old welcome grant or event rewards as restored.
- **Telegram:** real wallet enrollment and callback approval not tested; existing wallet-bound authorization RPC unchanged. Do not fund cards for over-limit acceptance until both enrolled chat ownership and callback handling pass.

## Security invariants preserved

Main-wallet plaintext remains device-only/in-memory. Card custody remains per-pocket only. Device transaction validation, signed owner actions, payment approval prompts, locked-vault branching, database serialization, non-spendable POP, fresh signed cause lookup, watch-only/default link consent and tracking restrictions are unchanged. No funds sent, token created, protected records exported or app published.

## Review and next acceptance

Review the changed source and tests, not only this checklist. Approve publication only after partner identity and payout blockers are resolved. Then run canonical-origin member SSO/backup and Telegram enrollment, a signed read-only NectarPay check, and separately approved real-phone normal-payment/POP acceptance. Give remains held until signed program-wallet handling is corrected and audited. Never count a progress acknowledgment as settlement.