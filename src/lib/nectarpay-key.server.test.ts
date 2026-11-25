import { afterEach, expect, it, vi } from "vitest";
import { nectarPayPartnerId, nectarPayPartnerKey } from "./nectarpay-key.server";

afterEach(() => vi.unstubAllEnvs());
it("does not reuse the source wallet's legacy NFC secret", () => {
  vi.stubEnv("NECTARPAY_PARTNER_KEY", "");
  vi.stubEnv("NFC_PAY_SECRET", "source-wallet-test-only-key");
  expect(nectarPayPartnerKey()).toBeUndefined();
});
it("accepts only an explicit UUID partner identity", () => {
  vi.stubEnv("NECTARPAY_PARTNER_ID", "11111111-1111-4111-8111-111111111111");
  expect(nectarPayPartnerId()).toBe("11111111-1111-4111-8111-111111111111");
  vi.stubEnv("NECTARPAY_PARTNER_ID", "np-give");
  expect(nectarPayPartnerId()).toBeUndefined();
});