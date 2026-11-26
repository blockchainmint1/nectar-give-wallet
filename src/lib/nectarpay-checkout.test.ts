import { describe, expect, it } from "vitest";
import { storeRequestFromScan } from "./nectarpay-checkout";
import { parseScan } from "./wallet/scan-parse";

describe("one merchant checkout for every scanner", () => {
  it("routes the honest.money $1.80 register QR through signed merchant lookup", () => {
    const code = "txc:TZmuPvVQuQcAWsijcoPsVw7JtoGQQ7pEaS?amount=1.8&asset=tsd&label=honest.money&inv=00d909bd-d415-4abd-9943-d5e611bb3a99";
    expect(storeRequestFromScan(parseScan(code))).toEqual({ qr: { invoiceId: "00d909bd-d415-4abd-9943-d5e611bb3a99", to: "TZmuPvVQuQcAWsijcoPsVw7JtoGQQ7pEaS", amount: 1.8, merchant: "honest.money", memo: null } });
  });
  it("routes NectarPay invoice links to the same checkout", () => {
    expect(storeRequestFromScan(parseScan("https://app.nectar-pay.com/pay/00d909bd-d415-4abd-9943-d5e611bb3a99?t=testnonce"))).toEqual({ invoiceId: "00d909bd-d415-4abd-9943-d5e611bb3a99", nonce: "testnonce" });
  });
  it("routes printed merchant stickers to the same checkout", () => {
    expect(storeRequestFromScan(parseScan("https://app.nectar-pay.com/s/ABC123"))).toEqual({ sticker: { code: "ABC123" } });
  });
  it("does not convert a plain peer address into a merchant checkout", () => {
    expect(storeRequestFromScan(parseScan("TZmuPvVQuQcAWsijcoPsVw7JtoGQQ7pEaS"))).toBeNull();
  });
});