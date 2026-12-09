import { describe, expect, it } from "vitest";
import { allowedReturnUrl, kycLinkWithReturn, toInstructions } from "./bridge.server";

describe("Bridge deposit instructions", () => {
  it("returns nothing when account or routing number is missing", () => {
    expect(toInstructions({ bank_name: "Lead Bank", bank_routing_number: "1" })).toBeNull();
  });
  it("keeps bank details and rails", () => {
    expect(toInstructions({ bank_name: "Lead Bank", bank_account_number: "9", bank_routing_number: "1", payment_rails: ["ach_push", "wire"] })?.rails).toEqual(["ach_push", "wire"]);
  });
});

describe("Bridge identity-check return address", () => {
  const back = "https://wallet.give.nectar-pay.com/bridge-return?kyc=1";
  it("adds our return page to Bridge's identity link", () => {
    const u = new URL(kycLinkWithReturn("https://bridge.withpersona.com/verify?reference-id=x", back));
    expect(u.searchParams.get("redirect-uri")).toBe(back);
    expect(u.searchParams.get("reference-id")).toBe("x");
  });
  it("refuses a return address on another site or page", () => {
    expect(() => allowedReturnUrl("https://evil.example/bridge-return")).toThrow();
    expect(() => allowedReturnUrl("https://wallet.give.nectar-pay.com/wallet")).toThrow();
    expect(() => allowedReturnUrl("https://wallet.give.nectar-pay.com.evil.example/bridge-return")).toThrow();
  });
  it("refuses an identity link that is not Bridge's", () => {
    expect(() => kycLinkWithReturn("https://withpersona.com.evil.example/verify", back)).toThrow();
    expect(() => kycLinkWithReturn("http://bridge.withpersona.com/verify", back)).toThrow();
  });
});
