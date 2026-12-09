import { describe, expect, it } from "vitest";
import { canShowBankInstructions, offerOneTap, offerRecheck } from "./bridge-presentation";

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

describe("one-tap delivery offer", () => {
  const popupEra = { stage: "ready", auto: true, destinationChanged: false, receivingDestination: null };
  it("offers one tap to a verified wallet with no bank details", () => {
    expect(offerOneTap({ stage: "needs-tsd", auto: true }, false)).toBe(true);
  });
  it("offers one tap to a wallet whose bank details came from the old popup", () => {
    expect(offerOneTap(popupEra, false)).toBe(true);
  });
  it("keeps the popup route while one-tap delivery is off", () => {
    expect(offerOneTap({ stage: "needs-tsd", auto: false }, false)).toBe(false);
    expect(offerOneTap({ ...popupEra, auto: false }, false)).toBe(false);
  });
  it("does not offer one tap when details are showing, changed or bound to a wallet", () => {
    expect(offerOneTap(popupEra, true)).toBe(false);
    expect(offerOneTap({ ...popupEra, destinationChanged: true }, false)).toBe(false);
    expect(offerOneTap({ ...popupEra, receivingDestination: "Tother" }, false)).toBe(false);
    expect(offerOneTap(null, false)).toBe(false);
  });
});

describe("re-check delivery for wallets that already have bank details", () => {
  const wallet = "TWalletOne";
  const bound = { stage: "ready", auto: true, destinationChanged: false, receivingDestination: wallet };
  it("is offered to the bound wallet when one-tap delivery is configured", () => {
    expect(offerRecheck(bound, wallet)).toBe(true);
  });
  it("is not offered to another wallet, an unbound wallet, a changed address, or without one-tap", () => {
    expect(offerRecheck(bound, "TWalletTwo")).toBe(false);
    expect(offerRecheck({ ...bound, receivingDestination: null }, wallet)).toBe(false);
    expect(offerRecheck({ ...bound, destinationChanged: true }, wallet)).toBe(false);
    expect(offerRecheck({ ...bound, auto: false }, wallet)).toBe(false);
    expect(offerRecheck({ ...bound, stage: "needs-tsd" }, wallet)).toBe(false);
    expect(offerRecheck(null, wallet)).toBe(false);
  });
});
