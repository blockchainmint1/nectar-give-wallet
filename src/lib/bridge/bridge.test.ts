import { describe, expect, it } from "vitest";
import { toInstructions } from "./bridge.server";

describe("Bridge deposit instructions", () => {
  it("returns nothing when account or routing number is missing", () => {
    expect(toInstructions({ bank_name: "Lead Bank", bank_routing_number: "1" })).toBeNull();
  });
  it("keeps bank details and rails", () => {
    expect(toInstructions({ bank_name: "Lead Bank", bank_account_number: "9", bank_routing_number: "1", payment_rails: ["ach_push", "wire"] })?.rails).toEqual(["ach_push", "wire"]);
  });
});
