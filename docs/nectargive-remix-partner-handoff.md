# NectarGIVE remix — NectarPay partner-ID handoff

Prepared November 25, 2026. For the **NectarPay App** project chat.

## Bobby's request

NectarGIVE is the wallet at **https://wallet.give.nectar-pay.com**. Its Honest Money site identity is **`np-give`**. That is **not** the NectarPay partner UUID.

The wallet has saved its own `NECTARPAY_PARTNER_KEY` securely, but Bobby cannot see a partner ID in NectarPay's Admin → Wallets & Give screen. Do not rotate or expose any saved key to resolve this.

## Confirmed source finding

Reviewed NectarPay snapshot commit `8db74e3c`:

- `docs/PARTNER_SIGNING_HANDOFF.md` requires `X-HME-Partner` containing the wallet's `card_partners.id`. Omitting it assumes the original CryptoPOP default partner.
- `src/routes/_authenticated.admin.give.tsx` already selects `id` for every wallet and has it as `p.id` inside `WalletRow`, but its expanded wallet settings never render the ID or a copy control.
- `src/lib/sticker-partner.server.ts`, `src/lib/payment-progress.server.ts` and POP claims select the active partner by this UUID.
- No public partner-discovery endpoint was found. This wallet chat cannot access NectarPay's private database or modify that project.

## Requested NectarPay change

1. Locate or create the **NectarGIVE wallet** partner entry, not the separate institution registry/Give portal entry.
2. Show a read-only **Partner ID** field using `p.id` in expanded wallet settings with a **Copy partner ID** control. The UUID is an identifier, not a private key.
3. Return only the NectarGIVE wallet's UUID in that project's chat. The wallet will save it as `NECTARPAY_PARTNER_ID`.
4. Confirm its payment address is **https://wallet.give.nectar-pay.com/api/public/card/pay**, its exact card domain is **wallet.give.nectar-pay.com**, its own partner key is set, and it is active. Do not silently make it the global default or reuse a sibling partner's key.
5. Confirm fresh signed sticker/QR lookup, progress and POP claim replies work for this explicit partner. A signed lookup to a nonexistent invoice should return a verifiable not-found response, not a signature refusal. Do not create a real bill or move money just to check credentials.

## Physical card routing

NectarPay routes physical cards by the NDEF web-address domain, falling back to its default partner when absent or unknown. Linking a UID in this wallet does **not** currently write an NDEF web address. Check/write the card's NectarGIVE web address using an approved NFC tool before a tap test. Do not reuse the original CryptoPOP domain on a NectarGIVE-issued test card or route a NectarGIVE card by global default.

## Give release blocker

The inherited wallet NFC executor still uses a fixed program address and checks `GIVE_FEE` against it, while modern NectarPay supplies `program_address` in signed responses. The cause wallet is fetched fresh, but this program-wallet path is not fully migrated. Review an on-device and NFC path that carries the verified program address through reservation and signing; no fixed payout-wallet fallback. Until audited, **no funded NFC Give split test**.

## What is already verified in the wallet

- Honest Money `np-give` signed trusted-site read: **47 sites**.
- Unfunded card link → saved limits → read-back → shutdown; encrypted key removed.
- NectarGIVE Telegram bot `@nectar_give_bot` connected; protected receiver accepts signed empty update, rejects unsigned requests.
- Existing POP property **#37** confirmed on the configured node; no new reward token created.
- Dedicated issuer secret saved, but issuer authority/funding and actual POP grant acceptance remain unverified.
- **238 safety tests passed**; no money sent and no publishing performed in this request.

## Acceptance after both projects are audited

Save the partner UUID here; confirm a signed read-only not-found lookup; verify member SSO and Telegram enrollment on the canonical wallet origin; use Bobby's separately approved small merchant payment to confirm register progress, settlement, POP issuance/history, and NFC routing. Do not treat a progress acknowledgment as settlement or retry a possibly broadcast transaction automatically.