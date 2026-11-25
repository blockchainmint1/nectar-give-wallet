# NectarGIVE NFC readiness — November 25, 2026

## Summary
Added the missing physical-card routing step, not payment activation. Card details offer Program card on Android Chrome/Web NFC, and a copyable canonical card URL for other devices. No secrets were changed, no real tags were written, no funds were sent, and nothing was published.

## Changes for review
- `src/lib/native/nfc-routing.ts`: receiving-only URL generation; explicit three-stage read/write/read-back lifecycle with timeouts. Reads the full normalized UID, requires a signed owner/card check before overwrite, writes one URL record, then verifies both UID and URL. Does not store UID, write keys, or lock tags.
- `src/lib/nfc-cards.functions.ts`: `nfcCheckCardUid` verifies the existing signed owner envelope and checks card ID, owner, keyed UID hash and not-retired status. Returns only a Boolean. No new table or policy.
- `src/components/nfc/nfc-page.tsx`: fresh payment approval, explicit destructive tag-content replacement consent, progress and verified-read-back states, copy-address fallback. Existing payment/limit/retirement behavior unchanged.
- `src/lib/native/nfc-routing.test.ts`: six concrete regression tests for canonical origin, correct UID/write, failed ownership, absent UID, incorrect URL and swapped verification card.

## Verified
- Full wallet suite **244/244 tests**, 31 files; preview build OK.
- Real unfunded card linked through UI; signed ownership lookup succeeded; simulated Web NFC write/read-back passed; wrong UID rejected with no new write.
- Daily limit changed to $450 and read back; test card retired and encrypted key removal followed the existing shutdown flow. A retired row remains intentionally so its pocket index is not reused.
- Phone-sized card detail view inspected; no runtime errors in the exercise.
- Local card endpoint accepted a correctly signed unknown-card request and safely declined it; unsigned request rejected with 401. Neither involved a real invoice or payment.

## Blocking external authorization
Two harmless signed requests to NectarPay's QR lookup returned **401, Invalid partner signature**, without a verifiable signed response. Requests used this project's saved explicit partner ID and partner key. This result cannot distinguish an inactive/missing partner row from mismatching credentials. Neither value or any value-derived diagnostic was emitted.

NectarPay must check the active NectarGIVE wallet partner row, its own shared key, payment URL `https://wallet.give.nectar-pay.com/api/public/card/pay`, and exact routing host `wallet.give.nectar-pay.com`. Do not switch to the global default, use a sibling's key, or rotate without coordination. A fresh signed nonexistent-invoice lookup should return a verifiable 404 before a funded test.

## Give payments remain blocked for funded acceptance
NectarPay snapshot `ad1bc7ad` publishes `program_address` in signed sticker/QR data, but excludes it from the public signed causes list. The inherited NFC executor still checks `GIVE_FEE` against a fixed program address; its normal invoice normalization drops program information, and reservation does not persist a verified program address. No unsafe fallback was enabled or bypassed in this task. Correcting this requires a coordinated, audited migration of verified program data through reservation/execution and both checkout paths. Do not fund a Give test meanwhile.

## Hardware limitations and acceptance
Physical Android Chrome/installed-browser testing is outstanding. Web NFC requires writable NDEF tags; not bank cards, locked tags or arbitrary RFID devices. iPhone browser does not implement this writer. User must keep the same tag present during writing and tap again for verification: Web NFC cannot atomically bind the physical write to the UID read earlier. A swapped tag or failed read-back can already have been overwritten, so failure must never claim no write occurred after the write stage. No production payment-readiness flag is persisted.

Before publication: independent security review. Then resolve partner authorization, verify actual tag routing from NectarPay's register, enroll Telegram approvals, and obtain separate consent for a funded normal-payment test. POP issuer/funding acceptance remains separate and unverified.