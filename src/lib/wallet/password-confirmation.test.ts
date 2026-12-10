import { describe, expect, it } from "vitest";
import { passwordsMismatch } from "./password-confirmation";

describe("wallet password confirmation", () => {
  it("detects a mistyped confirmation and clears when corrected", () => {
    expect(passwordsMismatch("Wallet-example-123", "Wallet-example-124")).toBe(true);
    expect(passwordsMismatch("Wallet-example-123", "Wallet-example-123")).toBe(false);
  });
  it("does not report a mismatch before confirmation is entered", () => {
    expect(passwordsMismatch("Wallet-example-123", "")).toBe(false);
  });
  it("preserves significant spaces and case", () => {
    expect(passwordsMismatch("Wallet-example-123", "wallet-example-123")).toBe(true);
    expect(passwordsMismatch("Wallet-example-123", "Wallet-example-123 ")).toBe(true);
  });
});