import { describe, expect, it } from "vitest";
import { ownerEnvelope } from "./nfc-cards";

// Standard public BIP39 test vector; never funded.
const PHRASE = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";

describe("owner requests are single-use", () => {
  it.each(["list", "update", "give-get", "give-set", "bridge-status"] as const)(
    "two identical %s requests never share a signature",
    (action) => {
      const a = ownerEnvelope(PHRASE, action, {});
      const b = ownerEnvelope(PHRASE, action, {});
      expect(a.sig).not.toBe(b.sig);
      expect(a.body).not.toBe(b.body);
      expect(JSON.parse(a.body).n).toMatch(/^[0-9a-f-]{36}$/);
    },
  );
});
