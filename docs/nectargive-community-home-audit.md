# NectarGIVE community-first homepage — auditor handoff

## Scope
Presentation/navigation only. The public homepage now leads with community imagery, local store discovery, cause browsing and events. The existing wallet screen is at `/wallet`, with the same loading/setup/locked/unlocked gates. CCV's community photo was copied as a real bundled asset; none of its payment code, fixed donation addresses, organization configuration or private records was imported.

## Review surface
- `src/routes/index.tsx`: public editorial homepage, links to existing content, wallet and legal pages; no balances or phrase access.
- `src/routes/wallet.index.tsx`: existing wallet composition moved intact, plus a public-home return link.
- `src/components/bottom-nav.tsx`, NFC page, settings, POP, order, transaction and recovery pages: wallet entry/return links now target `/wallet`.
- `/app` continues to redirect to the wallet. Existing URLs remain present; `/wallet/order/$id` is still a separate leaf.
- `src/styles.css`: homepage photograph contrast treatment and viewport-constrained height; existing installed-app safe-area rules retained.

## Unchanged safety boundaries
No signing, wallet derivation, biometric approval, payment, rewards, authorization, secret, database or partner configuration was changed. Homepage navigation never unlocks the vault. Community content is not a settlement or participation authorization signal. No tracking scripts were introduced.

## Validation
- Full wallet suite: 238/238 passing (30 files).
- Preview build reports OK.
- Mobile 390×844 and desktop 1357×907: homepage image rendered, no horizontal overflow, wallet setup entry and directory navigation passed, no browser runtime errors.
- Existing-wallet path: imported the same public unfunded test phrase used in prior checks; dashboard opened, returning home showed community content, reload locked the vault, and password unlock restored the dashboard. No payments or card changes made; balance/partner acceptance was not asserted.
- Real funded payment/card, physical-phone passkey and partner acceptance remain unverified and outside this presentation request.

## Release boundary
Do not publish without third-party audit approval. Existing NectarPay partner UUID, POP issuer acceptance and inherited program-wallet validation blockers remain unchanged; this homepage does not resolve them.