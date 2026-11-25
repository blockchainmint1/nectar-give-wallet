# NectarGIVE feature guide — remix readiness addendum

November 25, 2026. This addendum supersedes the source wallet's LIVE labels and hostnames for this remix's sign-in, card, payment and reward readiness. Other source-guide statuses are historical, not verified NectarGIVE launch claims.

## What testers and support can say

- NectarGIVE has no admin pages. The former directory, push notification and reward management URLs now show Page not found; shopper pages and existing protected services are unchanged.

- The homepage is now community-first: local store discovery, causes and gatherings are available before wallet setup or unlock. It uses NectarGIVE branding, not CCV's organization details.
- The homepage retains the basic wallet's fixed bottom navigation: Wallet, Directory, Events and POP. Homepage footer links are removed; legal pages remain available through Settings.
- **My wallet** opens `/wallet`, retaining the existing setup, password/biometric unlock and wallet dashboard. Coming back home does not unlock or expose balances. Wallet return links from cards, settings, POP and receipts still open the wallet.
- Homepage imagery and editorial content are not proof of live Give settlement, reward delivery, or a listed organization's participation. Existing remix payment blockers below still apply.

- **NectarGIVE** is an installable website at **https://wallet.give.nectar-pay.com**, not an APK or app-store download.
- Users' main-wallet phrases stay on their devices. Only the approved per-card pocket key is encrypted on the server. Reloading locks the main wallet.
- Card linking/settings are working in the preview: an unfunded card was linked, its daily approval setting changed and read back, then it was shut down and its encrypted key removed.
- New cards default to PIN every tap, approval over **$100 per tap** or **$500 in 24 hours**. Owners can adjust the existing settings. No limits were changed in this request.
- The Telegram connection is **NectarGIVE Notifications**, bot **@nectar_give_bot**. Its protected receiving address is registered; owners still need to connect their Telegram chat through the wallet. Real reply-button approvals are not yet verified.
- Honest Money calls use **np-give**. Its live signed trusted list verified **47 sites**. Member sign-in, backups, affiliate permissions and approved-origin round trips still need a real member test.
- Bobby chose to retain **POP**, existing managed property **#37**. POP is participation points, not spendable money. NectarPay computes rewards at **1 POP per $1 of full confirmed sale, rounded up**, with the wallet's existing **1,000 POP/day** cap. Separate merchant-dollar rewards are not the same thing.
- NectarPay's partner UUID, shared partner key and dedicated reward issuer secret are saved. A harmless signed lookup on November 25 returned **401 / Invalid partner signature**: NectarPay still needs to verify this wallet's active partner entry and matching credentials. Saving the UUID alone did not prove authorization.
- Card details now offer **Program card** in Android Chrome with Web NFC, or **Copy card address** on other browsers. Programming explicitly overwrites the tag's stored contents with its canonical NectarGIVE URL, checks the UID against the owner's linked card before writing, and verifies the UID and URL on a second tap. It writes no money or private keys and does not lock the tag. Physical-phone acceptance remains unverified.

## Tests already completed

1. Full wallet safety suite: **238 passed**.
2. Browser wallet phrase import/password setup using a public, unfunded test phrase.
3. NFC UID registration, encrypted card-key storage and card row read-back.
4. Card daily limit saved to **$450** for the unfunded test card, then read through the UI.
5. Mobile **390×844** and desktop **1357×907** layouts inspected; no horizontal overflow or browser runtime errors.
6. Test card marked lost; **0 active cards**, **0 encrypted card keys**, **0 card payments** after cleanup. A retired test row remains so its pocket index is not reused.
7. Honest Money signed registry read under the new site identity.
8. Telegram receiver rejected an unsigned request (**401**) and accepted a signed empty update (**200**).

## Phone-test order

1. Obtain auditor approval before publishing changes.
2. Resolve NectarPay's 401 partner refusal; confirm an active matching partner/key and a verified signed read-only not-found response.
3. Open the canonical wallet site; create/import only your own wallet phrase and check locked/unlocked behavior.
4. Sign in with Honest Money and test backup permissions using a real member session.
5. Connect Telegram alerts and verify `/start` enrollment for your wallet.
6. Link a real NFC card. Android Chrome supports NFC reads/programming; iPhone browser uses UID entry/QR and an external NFC tool for programming. Program only a writable NDEF tag belonging to the selected card and verify its NectarGIVE URL. Never lock the tag or program a bank card.
7. Verify the dedicated POP issuer's authorization and fee funds without transferring any shopper keys to the server.
8. Only after separate funds approval, run a small normal merchant payment and confirm NectarPay settlement plus POP history.
9. **Do not test a funded Give card split yet:** inherited fixed program-wallet validation requires correction and third-party review first.

## Never promise yet

- That all remixed production payments or POP grants work.
- That connecting Telegram automatically enrolls a member or proves approval-button delivery.
- That a trusted-list read proves HME SSO/backup permissions.
- That old source-wallet cards/settings were imported; the remix initially had no card rows.
- That the saved minting key is authorized or funded just because it is set.
- That a progress notice settles a sale, or that a possibly broadcast transaction is safe to resend.