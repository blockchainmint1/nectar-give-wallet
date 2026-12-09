import { describe, expect, it } from "vitest";
import { canShowBankInstructions } from "./bridge-presentation";

const address = `0x${"a".repeat(40)}`;
describe("direct Bridge bank instruction visibility", () => {
  it("does not show saved bank details without a receiving connection", () => {
    expect(canShowBankInstructions(null, null, address, "base", false)).toBe(false);
  });
  it("requires the receiving address and network to match", () => {
    expect(canShowBankInstructions(address, "base", `0x${"b".repeat(40)}`, "base", false)).toBe(false);
    expect(canShowBankInstructions(address, "ethereum", address, "base", false)).toBe(false);
    expect(canShowBankInstructions(address, "base", address, "base", true)).toBe(false);
  });
  it("shows instructions for the matching verified connection", () => {
    expect(canShowBankInstructions(address, "base", address.toUpperCase(), "base", false)).toBe(true);
  });
});